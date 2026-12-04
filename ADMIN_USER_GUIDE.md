# Admin User Guide (অ্যাডমিন গাইড)

এই গাইডে একজন Admin কীভাবে Admin Panel ব্যবহার করে পুরো স্টোর পরিচালনা করবেন এবং কোন কাজ কোথায় করবেন তার সম্পূর্ণ নির্দেশনা দেওয়া হয়েছে।

> **নোট:** Admin-এর বিস্তারিত Product Add গাইডের জন্য [ADMIN_PRODUCT_ADD_GUIDE.md](file:///home/towsif/towsif/res/updated/reshans-new/ADMIN_PRODUCT_ADD_GUIDE.md) দেখুন।

---

## ১. Admin Panel-এ লগইন ও নিরাপত্তা

* **Login পেজ:** `/admin/login`
* **লগইন প্রক্রিয়া:**
  1. প্রথমে Security Passcode (প্রথমবার হলে সেটআপ করতে হবে) ভেরিফাই করতে হবে।
  2. এরপর Admin Email ও Password দিয়ে সাইন ইন করতে হবে।
* **সতর্কতা:**
  * Admin অ্যাকাউন্ট দিয়ে Storefront-এ অর্ডার করা যাবে না (`"Admin can't make Order"`)।
  * একই ব্রাউজারে Customer বা Admin যেকোনো অ্যাকাউন্ট থেকে Logout করলে নিরাপত্তার জন্য সব সেশনই লগআউট হয়ে যাবে।

---

## ২. Admin Dashboard-এর সকল সেকশন ও কাজ

Admin Sidebar বা Top Navbar থেকে নিচের সেকশনগুলোতে যাওয়া যাবে:

| সেকশন / ট্যাব | কোথায় যাবেন (Route) | কী কী কাজ করা যাবে |
| :--- | :--- | :--- |
| **Overview** | `/admin` | মোট বিক্রি (Revenue), মোট অর্ডার, কাস্টমার সংখ্যা, লো-স্টক অ্যালার্ট, সাম্প্রতিক অর্ডার ও সেলস চার্ট দেখা। |
| **Products** | `/admin/products` | নতুন প্রোডাক্ট যোগ করা, Cloudinary-তে প্রোডাক্টের ছবি আপলোড করা, দাম/সাইজ/ডিসকাউন্ট/স্টক/Placement (Page ও Category) এডিট করা, সার্চ ও ফিল্টার করা এবং প্রোডাক্ট ডিলিট করা। |
| **Orders** | `/admin/orders` | সব কাস্টমারের অর্ডার দেখা, অর্ডার স্ট্যাটাস পরিবর্তন করা (`Pending`, `Processing`, `Shipped`, `Delivered`, `Cancelled`), রিফান্ড রেকর্ড করা এবং অর্ডারের বিস্তারিত ও bKash TrxID যাচাই করা। |
| **Customers** | `/admin/customers` | কাস্টমারদের তালিকা, অর্ডার হিস্ট্রি ও মোট খরচ দেখা এবং কাস্টমার অ্যাকাউন্টের স্ট্যাটাস (`Active` / `Blocked`) পরিবর্তন করা। |
| **All Users** | `/admin/all-users` | সিস্টেমের সব ইউজার দেখা, ইউজার স্ট্যাটাস পরিবর্তন করা এবং প্রয়োজনে ইউজারের পাসওয়ার্ড রিসেট করা। |
| **Categories** | `/admin/categories` | বিভিন্ন পেজের (`Shop`, `Men`, `Reshan's She`, `Collections`) অধীনে নতুন Category যোগ করা, Cloudinary-তে ক্যাটাগরি ইমেজ আপলোড করা, এডিট ও ডিলিট করা। (প্রোডাক্ট যোগ করার আগে ওই পেজে ক্যাটাগরি থাকা জরুরি)। |
| **Inventory** | `/admin/inventory` | সব প্রোডাক্টের স্টক পরিমাণ মনিটর করা, স্টক সংখ্যা দ্রুত আপডেট করা এবং Out-of-Stock / Low-Stock প্রোডাক্ট ম্যানেজ করা। |
| **Banners & Marquee** | `/admin/banners` | হোমপেজের ব্যানার ছবি/টেক্সট আপডেট করা, ব্যানার Show/Hide টগল করা এবং উপরের Marquee Announcement টেক্সট লাইভ পরিবর্তন করা। |
| **Coupons** | `/admin/coupons` | নতুন ডিসকাউন্ট কুপন কোড তৈরি করা (Percentage বা Fixed amount, Minimum spend, Usage limit), কুপন Active/Inactive করা, কপি ও ডিলিট করা। |
| **Reviews** | `/admin/reviews` | কাস্টমারদের সাবমিট করা রিভিউ যাচাই করে **Approve** (স্টোরে পাবলিশ), **Reject**, **Hide/Unhide** অথবা স্থায়ীভাবে **Delete** করা। |
| **Returns** | `/admin/returns` | কাস্টমারদের **Order Return Request** দেখা, স্ট্যাটাস আপডেট করা (`Pending`, `Approved`, `Rejected`, `Completed`) এবং `adminNotes` যোগ করা। |
| **Settings** | `/admin/settings` | স্টোরের নাম, ফোন নম্বর, ইমেইল, Instagram লিংক, bKash মার্চেন্ট/পার্সোনাল নম্বর, Delivery Charge (Inside Dhaka / Outside Dhaka), Free Shipping Threshold ও Payment Methods (bKash / COD) কনফিগার করা। |
| **Profile & Security** | `/admin/profile` অথবা `/admin/security` | Admin-এর নাম ও Cloudinary প্রোফাইল ছবি আপডেট করা, Admin পাসওয়ার্ড পরিবর্তন করা এবং অন্যান্য ডিভাইসের সেশন Revoke (Sign out all other devices) করা। |

---

## ৩. দৈনন্দিন কাজের আদর্শ ধাপ (Quick Workflow)

1. **নতুন প্রোডাক্ট স্টোরে আনতে:** প্রথমে `/admin/categories`-এ গিয়ে সঠিক Page-এ Category আছে কিনা দেখে নিন -> তারপর `/admin/products`-এ গিয়ে **Add Product** করুন।
2. **অর্ডার প্রসেস করতে:** Top Navbar-এর নোটিফিকেশন বেল বা `/admin/orders`-এ গিয়ে নতুন অর্ডার চেক করুন -> পেমেন্ট যাচাই করে স্ট্যাটাস `Processing` -> `Shipped` -> `Delivered` করুন।
3. **কাস্টমার রিভিউ ও রিটার্ন দেখতে:** `/admin/reviews`-এ গিয়ে পেন্ডিং রিভিউ Approve করুন এবং `/admin/returns`-এ গিয়ে রিটার্ন রিকোয়েস্ট হ্যান্ডেল করুন।
4. **অফার বা ডেলিভারি চার্জ বদলাতে:** `/admin/coupons`-এ কুপন এবং `/admin/settings`-এ শিপিং চার্জ বা পেমেন্ট অপশন আপডেট করুন।
