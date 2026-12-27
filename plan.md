# Project Name: FIND MY CAMPUS

### Tech Stack:
- React.js (Vite)
- Tailwind CSS
- Typescript
- Firebase
- Google maps

### Base Features
- Multi tenancy
- Branch locator
- Authentication
- Google login / Magic link

#### Access Hirarchy
- Super Admin (Account Owner)
- Global coordinator, may include assistant personnel
- Branch Coordinator, may include Assistant personnel
- Dashboard (visitors (branch scoped), contacts, blogs, branches, coordinators, etc...). You can also include relevant infos
- Role assignment

##### Branch info
- name
- logo
- location (Coordination on google maps)
- coordinator (Name, Phone number, email address) - (Can entered or selected from a list of the tenant cordinators)
- Blogs (Tenant and branch scoped, might include announcements, latest sermons, news letter etc...)
  - Blogs should accept user reactions
- Slug setup
- Image (branch)
- Contact coordinator - (email, phone call, whatsapp)
- request for direction

#### App configuration
- Theme selection - Default (Lemon, white and deep blue)
- Font selection - Default given
- Both Dark and Light mode
- Tenant and branch slug setup
- Footer info configuration (Name, address, socials, T&C, contact info, etc...)

#### Global App config
- Admin Dashbaord
  - View all tenants
  - Block tenant
  - Change tenant visibility

---

Context:
This a campus/church branch locator, Users should be able to search for list of tenants publicly. Users do not need to be authenticated. 

Problem statement: Most churches are conflicted with how to get users to find the closest campus/branch to their current location, and most times struggle with who to contact to get right direction

---

The name `FIND MY CAMPUS` is still open for suggestions if you find anything more suitable.