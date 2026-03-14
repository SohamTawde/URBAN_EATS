🍔 Urban Eats – Smart Restaurant Management System
Urban Eats is a full-stack, real-time restaurant management application designed to bridge the gap between customers and restaurant owners. It features a high-performance Java backend, a cross-platform desktop app for owners, and a responsive web interface for customers.

🚀 Key Features
🛒 Customer Experience
Interactive Menu: Explore dishes with real-time pricing and dynamic category filtering.
Smart Cart System: Seamlessly add/remove items with instant subtotal and tax calculations.
Order Tracking: Visual status updates (Preparing 🔴, Out for Delivery 🟡, Delivered 🟢) with color-coded tracking.
Digital Receipts: Auto-generated itemized bills for every order.
Feedback Loop: Rate your meal and receive direct replies from the restaurant owner.
💼 Owner Dashboard (Desktop App)
Menu Control: Sophisticated "Add/Edit" system with an Automated Image Sourcing engine that downloads and stores external URLs locally for reliability.
Prep Time Management: Set estimated preparation times (ETA) per dish to manage customer expectations.
Reservation System: Real-time seat booking management with in-place status updates.
Customer Engagement: Review and reply to customer feedback directly from the dashboard.
🛡️ Security & Performance
JWT Authentication: Secure, stateless user sessions using JSON Web Tokens.
Role-Based Access Control (RBAC): Strict separation between Customer and Owner administrative privileges.
Asset Optimization: Local caching of menu images for ultra-fast load times.
Config Hiding: Production-ready 

.gitignore
 setup to protect sensitive database and SMTP credentials.
🛠️ Tech Stack
Backend: Java 21, Spring Boot 3.x, Spring Security (JWT)
Database: MongoDB (NoSQL)
Desktop App: Electron.js
Frontend: HTML5, Vanilla JavaScript, Tailwind CSS (Modern UI)
Utilities: Maven, SMTP (Gmail Integration for OTP/Reset), SLF4J (Logging)
