const db = require('../config/db')
const createNotification = require('../utils/notificationHelper')

// --------------------------------------------------
// GET BOOKABLE RESOURCES
// --------------------------------------------------

const getBookableResources = async (req, res) => {
  try {
    const institution_id = req.user.institution_id

    const [resources] = await db.query(
      `SELECT
        resource_id,
        resource_name,
        resource_type,
        location,
        capacity,
        description,
        availability_status
       FROM resources
       WHERE institution_id = ?
       AND is_bookable = TRUE
       AND availability_status = 'available'
       ORDER BY resource_name ASC`,
      [institution_id]
    )

    res.json({ resources })
  } catch (error) {
    console.error(error)
    res.status(500).json({
      message: 'Failed to fetch resources'
    })
  }
}

// --------------------------------------------------
// CHECK RESOURCE AVAILABILITY
// --------------------------------------------------

const checkResourceAvailability = async (
  resource_id,
  booking_date,
  start_time,
  end_time
) => {
  const [conflicts] = await db.query(
    `SELECT booking_id
     FROM bookings
     WHERE resource_id = ?
     AND booking_date = ?
     AND status IN ('pending', 'approved')
     AND start_time < ?
     AND end_time > ?
     LIMIT 1`,
    [
      resource_id,
      booking_date,
      end_time,
      start_time
    ]
  )

  return conflicts.length === 0
}

// --------------------------------------------------
// CREATE BOOKING
// --------------------------------------------------

const createBooking = async (req, res) => {
  try {
    const user_id = req.user.user_id
    const institution_id = req.user.institution_id

    const {
      resource_id,
      booking_date,
      start_time,
      end_time,
      purpose,
      participants
    } = req.body

    // -------------------------------
    // REQUIRED FIELDS
    // -------------------------------

    if (
      !resource_id ||
      !booking_date ||
      !start_time ||
      !end_time ||
      !purpose
    ) {
      return res.status(400).json({
        message: 'All required fields must be provided'
      })
    }

    // -------------------------------
    // TIME VALIDATION
    // -------------------------------

    if (start_time >= end_time) {
      return res.status(400).json({
        message: 'End time must be after start time'
      })
    }

    // -------------------------------
    // DATE VALIDATION
    // -------------------------------

    const [dateCheck] = await db.query(
      `SELECT
        ? < CURDATE() AS is_past,
        ? = CURDATE() AS is_today`,
      [booking_date, booking_date]
    )

    if (dateCheck[0].is_past) {
      return res.status(400).json({
        message: 'Booking date cannot be in the past'
      })
    }

    if (
      dateCheck[0].is_today &&
      end_time <= new Date()
        .toTimeString()
        .slice(0, 8)
    ) {
      return res.status(400).json({
        message: 'The selected time has already passed'
      })
    }

    // -------------------------------
    // PARTICIPANTS VALIDATION
    // -------------------------------

    if (
      participants !== undefined &&
      participants !== null &&
      participants !== ''
    ) {
      if (
        !Number.isInteger(Number(participants)) ||
        Number(participants) <= 0
      ) {
        return res.status(400).json({
          message: 'Participants must be a valid number'
        })
      }
    }

    // -------------------------------
    // RESOURCE VALIDATION
    // -------------------------------

    const [resources] = await db.query(
      `SELECT
        resource_id,
        resource_name,
        capacity
       FROM resources
       WHERE resource_id = ?
       AND institution_id = ?
       AND is_bookable = TRUE
       AND availability_status = 'available'`,
      [resource_id, institution_id]
    )

    if (resources.length === 0) {
      return res.status(400).json({
        message: 'Selected resource is not available for booking'
      })
    }

    const resource = resources[0]

    // -------------------------------
    // CAPACITY VALIDATION
    // -------------------------------

    if (
      participants &&
      resource.capacity &&
      Number(participants) > Number(resource.capacity)
    ) {
      return res.status(400).json({
        message: `This resource has a maximum capacity of ${resource.capacity}`
      })
    }

    // -------------------------------
    // OVERLAP CHECK
    // -------------------------------

    const isAvailable = await checkResourceAvailability(
      resource_id,
      booking_date,
      start_time,
      end_time
    )

    if (!isAvailable) {
      return res.status(409).json({
        message:
          'This resource is already booked during the selected time.'
      })
    }

    // -------------------------------
    // CREATE BOOKING
    // -------------------------------

    const [result] = await db.query(
      `INSERT INTO bookings
       (
         resource_id,
         user_id,
         booking_date,
         start_time,
         end_time,
         purpose,
         participants,
         status
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        resource_id,
        user_id,
        booking_date,
        start_time,
        end_time,
        purpose,
        participants || null
      ]
    )

        try {
      await createNotification({
        user_id,
        title: 'Booking Request Submitted',
        message: `Your booking request for ${resource.resource_name} has been submitted successfully.`,
        notification_type: 'booking',
        reference_id: result.insertId
      })
    } catch (notificationError) {
      console.error('Booking notification error:', notificationError)
    }

    res.status(201).json({
      message: 'Booking request submitted successfully',
      booking_id: result.insertId
    })
  } catch (error) {
    console.error(error)

    res.status(500).json({
      message: 'Failed to create booking'
    })
  }
}

// --------------------------------------------------
// GET MY BOOKINGS
// --------------------------------------------------

const getMyBookings = async (req, res) => {
  try {
    const user_id = req.user.user_id

    const [bookings] = await db.query(
      `SELECT
        b.booking_id,
        b.booking_date,
        b.start_time,
        b.end_time,
        b.purpose,
        b.participants,
        b.status,
        b.remarks,
        b.created_at,
        r.resource_name,
        r.resource_type,
        r.location
       FROM bookings b
       JOIN resources r
         ON b.resource_id = r.resource_id
       WHERE b.user_id = ?
       ORDER BY
         b.booking_date DESC,
         b.start_time DESC`,
      [user_id]
    )

    res.json({ bookings })
  } catch (error) {
    console.error(error)

    res.status(500).json({
      message: 'Failed to fetch bookings'
    })
  }
}

// --------------------------------------------------
// CANCEL MY BOOKING
// --------------------------------------------------

const cancelBooking = async (req, res) => {
  try {
    const user_id = req.user.user_id
    const { booking_id } = req.params

    const [bookings] = await db.query(
      `SELECT
        booking_id,
        status
       FROM bookings
       WHERE booking_id = ?
       AND user_id = ?`,
      [booking_id, user_id]
    )

    if (bookings.length === 0) {
      return res.status(404).json({
        message: 'Booking not found'
      })
    }

    if (
      bookings[0].status === 'cancelled' ||
      bookings[0].status === 'rejected'
    ) {
      return res.status(400).json({
        message: 'This booking cannot be cancelled'
      })
    }

    await db.query(
      `UPDATE bookings
       SET status = 'cancelled'
       WHERE booking_id = ?
       AND user_id = ?`,
      [booking_id, user_id]
    )

        try {
      await createNotification({
        user_id,
        title: 'Booking Cancelled',
        message: `Your booking request #${booking_id} has been cancelled successfully.`,
        notification_type: 'booking',
        reference_id: Number(booking_id)
      })
    } catch (notificationError) {
      console.error('Booking cancellation notification error:', notificationError)
    }

    res.json({
      message: 'Booking cancelled successfully'
    })
  } catch (error) {
    console.error(error)

    res.status(500).json({
      message: 'Failed to cancel booking'
    })
  }
}

module.exports = {
  getBookableResources,
  createBooking,
  getMyBookings,
  cancelBooking
}