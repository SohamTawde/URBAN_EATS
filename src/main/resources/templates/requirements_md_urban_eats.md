# Urban Eats – Requirements Document

## 1. Project Overview
Urban Eats is a web-based food ordering system designed for both customers and restaurant owners. The platform will allow customers to browse food items, place orders, and interact with an intelligent chatbot. Restaurant owners will have a management dashboard to manage menu items, view analytics, and review job applications submitted through a careers page.

---

# 2. Core Features

## 2.1 Customer Side

### 2.1.1 Customer Chatbot
The system will include an AI chatbot available to customers to assist with ordering and support.

**Greeting Message**
When the chatbot opens it should display:

"Hey there! Welcome to Urban Eats. What would you like today?"

Below the message there will be **quick selectable buttons** such as:
- Burgers
- Pizza
- Lunch
- Drinks
- Desserts
- View Full Menu

**Capabilities of Customer Chatbot**

1. Suggest "Today's Specials" to customers.
2. Recommend menu items based on user requests.
3. Automatically add items to the customer's cart when requested.
4. Help customers browse menu categories.
5. Provide customer support (order help, menu information, etc).

**Example Interactions**
- Customer: "I want a burger"
- Chatbot: Suggests burger options and can directly add selected item to cart.

- Customer: "What's today's special?"
- Chatbot: Displays special dishes.

---

## 2.2 Cart System

Customers must be able to:

- Add items to cart
- Remove items from cart
- Update quantity
- View total price
- Place order

The chatbot should also be able to **automatically add items to the cart** when the user confirms an item.

---

# 3. Owner Side (Admin Dashboard)

The owner dashboard allows restaurant managers to control the system.

### 3.1 Owner Chatbot

When the owner opens the dashboard chatbot it should greet:

"Welcome back! How can I assist you today?"

The chatbot should allow the owner to perform management actions.

### 3.2 Owner Chatbot Capabilities

The chatbot should allow the owner to:

- View analytics
- Add new menu item
- Edit menu item
- Delete menu item
- View customer activity

Example commands:

"Add a new pizza"
"Show today's analytics"
"Delete burger combo"

---

### 3.3 Menu Management

Owners must be able to:

- Add new food items
- Upload item image
- Set price
- Assign category
- Edit existing items
- Delete items

---

### 3.4 Analytics Dashboard

The owner should be able to see:

- Total orders
- Popular menu items
- Daily sales
- Revenue overview

---

# 4. Careers Page

The platform will include a **Careers Page** where users can apply for jobs at the restaurant.

### 4.1 Job Listings

The owner should be able to create job listings such as:

- Chef
- Delivery Partner
- Cashier
- Kitchen Staff

Each listing should include:

- Job title
- Job description
- Required skills

---

### 4.2 Job Application Form

Applicants must provide:

- Full Name
- Email
- Phone Number
- Position applying for
- Resume / CV upload

The CV must be uploaded in **PDF or DOCX format**.

---

### 4.3 Application Management (Owner)

The owner should be able to:

- View submitted applications
- Download CV files
- Accept application
- Reject application

Each application should display:

- Applicant name
- Applied role
- Resume
- Status (Pending / Accepted / Rejected)

---

# 5. User Roles

### Customer
- Browse menu
- Order food
- Chat with ordering assistant chatbot
- Receive suggestions

### Owner
- Manage menu
- View analytics
- Use management chatbot
- Review job applications

---

# 6. Technical Stack (Planned)

Frontend:
- TailwindCSS
- HTML
- JavaScript

Backend:
- Spring Boot

Database:
- MySQL

---

# 7. Future Enhancements

Possible future improvements:

- AI powered food recommendations
- Order tracking
- Payment gateway integration
- Multi-restaurant support
- Chatbot voice support

---

# 8. Summary

Urban Eats will provide an intelligent food ordering experience with AI assistance for both customers and restaurant owners. The system will combine food ordering, automated chatbot interaction, menu management, analytics, and recruitment features into a single platform.

