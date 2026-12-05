# Admin User Guide (অ্যাডমিন গাইড)

এই গাইডে একজন Admin কীভাবে Admin Panel ব্যবহার করে পুরো স্টোর পরিচালনা করবেন এবং কোন কাজ কোথায় করবেন তার সম্পূর্ণ নির্দেশনা দেওয়া হয়েছে।

> **নোট:** Admin-এর বিস্তারিত Product Add গাইডের জন্য [ADMIN_PRODUCT_ADD_GUIDE.md](file:///home/towsif/towsif/res/updated/reshans-new/ADMIN_PRODUCT_ADD_GUIDE.md) দেখুন।

---

## ১. Admin Panel-এ লগইন ও নিরাপত্তা

* **Login পেজ:** `/admin/login`
* **লগইন প্রক্রিয়া:**
  1. প্রথমে Security Passcode (প্রথমবার হলে সেটআপ করতে হবে) ভেরিফাই করতে হবে।
  2. এরপর Admin Email ও Password দিয়ে সাইন ইন করতে হবে।
* **নিরাপত্তা নিয়মাবলি:**
  * Admin অ্যাকাউন্ট দিয়ে Storefront-এ অর্ডার করা যাবে না (`"Admin can't make Order"`)।
  * একই ব্রাউজারে Customer বা Admin যেকোনো অ্যাকাউন্ট থেকে Logout করলে ওই ব্রাউজারের সব সেশন (Customer ও Admin উভয়ই) সম্পূর্ণভাবে লগআউট হয়ে যাবে — পুনরায় লগইন ছাড়া অন্য অ্যাকাউন্টে ঢোকা যাবে না।

---

## ২. Admin Dashboard-এর সকল সেকশন ও কাজ

| সেকশন / ট্যাব | কোথায় যাবেন (Route) | কী কী কাজ করা যাবে |
| :--- | :--- | :--- |
| **Overview** | `/admin` | **ডায়নামিক অ্যানালিটিক্স:** আসল অর্ডার ডেটা থেকে মোট Revenue (Cancelled/Refunded বাদে), Total Orders, Customers, Active Products; `week` / `month` / `year` ফিল্টারসহ ডায়নামিক Revenue গ্রাফ, গত ৭ দিনের Weekly Order Volume গ্রাফ, Busiest Delivery Day, Recent Orders ও Top Selling Styles দেখা। |
| **Products** | `/admin/products` | নতুন প্রোডাক্ট যোগ, একাধিক স্টাইল/অ্যাঙ্গেল ছবি (প্রতিটি সর্বোচ্চ 2048 KB), অপশনাল ভিডিও (সর্বোচ্চ 25 MB), এবং Color Picker/Hex/Name ও কালার-ভিত্তিক একাধিক ছবিসহ Color Variants ম্যানেজ করা (Save করার সময় ভেতরে ভেতরে Cloudinary-তে আপলোড হয়)। |
| **Orders** | `/admin/orders` | সব কাস্টমারের অর্ডার দেখা, অর্ডার স্ট্যাটাস পরিবর্তন (`Pending`, `Processing`, `Shipped`, `Delivered`, `Cancelled`), রিফান্ড রেকর্ড এবং bKash TrxID যাচাই করা। |
| **Customers** | `/admin/customers` | কাস্টমারদের তালিকা, অর্ডার হিস্ট্রি ও মোট খরচ দেখা এবং অ্যাকাউন্ট স্ট্যাটাস (`Active` / `Blocked`) পরিবর্তন করা। |
| **All Users** | `/admin/all-users` | সিস্টেমের সব ইউজার দেখা, স্ট্যাটাস পরিবর্তন এবং প্রয়োজনে ইউজারের পাসওয়ার্ড রিসেট করা। |
| **Categories** | `/admin/categories` | বিভিন্ন পেজের (`Shop`, `Men`, `Reshan's She`, `Collections`) অধীনে নতুন Category তৈরি ও Edit করা (সুন্দর Image Dropzone সহ, সর্বোচ্চ 2048 KB; Save করার সময় Cloudinary-তে আপলোড হয়) এবং Brand যোগ/ডিলিট করা। |
| **Inventory** | `/admin/inventory` | সব প্রোডাক্টের স্টক পরিমাণ মনিটর ও দ্রুত আপডেট করা এবং Out-of-Stock / Low-Stock প্রোডাক্ট ম্যানেজ করা। |
| **Banners & Marquee** | `/admin/banners` | হোমপেজের ব্যানার ছবি/টেক্সট আপডেট, Show/Hide টগল এবং উপরের Marquee Announcement টেক্সট লাইভ পরিবর্তন করা। |
| **Coupons** | `/admin/coupons` | নতুন ডিসকাউন্ট ভাউচার তৈরি (Percentage বা Fixed BDT, Min Spend, Usage Limit), **কাস্টম ক্যালেন্ডার** থেকে আজকের তারিখ বা সামনের যেকোনো দিন Expiry হিসেবে সেট করা (`+7 Days`, `+30 Days`, `+3 Months`, `Month End` শর্টকাটসহ), Active/Deactivate, কপি ও ডিলিট করা। |
| **Reviews** | `/admin/reviews` | কাস্টমারদের সাবমিট করা রিভিউ যাচাই করে **Approve**, **Reject**, **Hide/Unhide** বা স্থায়ীভাবে **Delete** করা। |
| **Returns** | `/admin/returns` | কাস্টমারদের **Order Return Request** দেখা, স্ট্যাটাস আপডেট (`Pending`, `Approved`, `Rejected`, `Completed`) ও `adminNotes` যোগ করা। |
| **Settings** | `/admin/settings` | স্টোরের নাম, ফোন, ইমেইল, Instagram লিংক, bKash নম্বর, Delivery Charge (Inside/Outside Dhaka), Free Shipping Threshold ও Payment Methods (bKash / COD) কনফিগার করা। |
| **Profile & Security** | `/admin/profile` বা `/admin/security` | Admin-এর নাম ও প্রোফাইল ছবি আপডেট, পাসওয়ার্ড পরিবর্তন এবং অন্যান্য ডিভাইসের সেশন Revoke করা। |

---

## ৩. দৈনন্দিন কাজের আদর্শ ধাপ (Quick Workflow)

1. **নতুন প্রোডাক্ট স্টোরে আনতে:** প্রথমে `/admin/categories`-এ গিয়ে সঠিক Page-এ Category আছে কিনা দেখে নিন -> তারপর `/admin/products`-এ গিয়ে **Add Product** করে ছবি/ভিডিও, কালার ভ্যারিয়েন্ট ও Placement সেট করে Save করুন।
2. **অর্ডার প্রসেস করতে:** `/admin/orders`-এ গিয়ে নতুন অর্ডার ও পেমেন্ট যাচাই করে স্ট্যাটাস `Processing` -> `Shipped` -> `Delivered` করুন।
3. **অফার ও রিভিউ দেখতে:** `/admin/coupons`-এ প্রোমো ভাউচার তৈরি করুন, `/admin/reviews`-এ পেন্ডিং রিভিউ Approve করুন এবং `/admin/returns`-এ রিটার্ন রিকোয়েস্ট হ্যান্ডেল করুন।
