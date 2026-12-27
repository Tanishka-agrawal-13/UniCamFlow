UniCamFlow

One Campus. One Connected Experience.

UniCamFlow is a centralized campus management platform designed to simplify and organize everyday campus services through a single digital platform.

It aims to make campus interactions more convenient by bringing essential services such as resource booking, maintenance management, service requests, and profile management together in one place.

Overview

Managing different campus services through separate processes can be inconvenient and time-consuming. UniCamFlow aims to streamline these interactions by providing a centralized platform for students and administrators.

Key Features

- **Student Dashboard** – A centralized place to access campus services.
- **Resource Booking** – Manage and request campus resource bookings.
- **Maintenance Management** – Submit and manage maintenance requests.
- **Service Requests** – Handle campus-related service requests.
- **Profile Management** – Manage user profile information.
- **Administrative Management** – Manage resources and administrative operations.
- **Authentication** – User registration and login with password hashing and JWT-based authentication.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite |
| Backend | Node.js, Express.js |
| Database | MySQL |
| Database Driver | MySQL2 |
| Authentication | JWT, bcryptjs |
| Development Tools | VS Code, Git, GitHub |

## Project Structure

```text
UniCamFlow/
│
├── client/
│   ├── public/
│   └── src/
│       ├── assets/
│       ├── pages/
│       ├── App.jsx
│       ├── App.css
│       └── main.jsx
│
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── routes/
│   ├── uploads/
│   ├── server.js
│   └── package.json
│
├── .gitignore
└── README.md
```

## Installation & Setup

### Prerequisites

- Node.js and npm
- MySQL Server
- Git

### 1. Clone the repository

```bash
git clone https://github.com/Tanishka-agrawal-13/UniCamFlow.git
cd UniCamFlow
```

### 2. Setup the Backend

```bash
cd server
npm install
```

Create a `.env` file inside the `server` directory and configure:

```env
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=unicamflow
JWT_SECRET=your_jwt_secret
```

Configure your MySQL database and required tables using your project's database schema.

Start the backend:

```bash
npm start
```

### 3. Setup the Frontend

Open another terminal:

```bash
cd client
npm install
npm run dev
```

Open the local URL displayed by Vite in your browser.

## Future Improvements

- Enhanced dashboard experience.
- Additional campus service modules.
- Improved notifications and request tracking.
- Further UI/UX enhancements.
- Deployment for online accessibility.

## Author

**Tanishka Agrawal**

GitHub: [Tanishka-agrawal-13](https://github.com/Tanishka-agrawal-13)

---

*UniCamFlow – Bringing campus services together, one flow at a time.*
