# Admin Product Add Guide (অ্যাডমিন প্রোডাক্ট যোগ করার গাইড)

এই গাইডে দেখানো হয়েছে একজন Admin কীভাবে Admin Panel থেকে নতুন Product যোগ করবেন এবং Storefront-এ সঠিকভাবে Publish করবেন।

---

## ১. Admin Panel-এ Login করা

1. ব্রাউজারে `/admin/login` পেজে যান।
2. Security Passcode (প্রয়োজন হলে) এবং Admin Email ও Password দিয়ে লগইন করুন।
3. লগইন সফল হলে Admin Dashboard-এ চলে আসবেন।

---

## ২. Products সেকশনে যাওয়া

1. Admin Sidebar থেকে **Products** (`/admin/products`) ট্যাবে ক্লিক করুন।
2. ডানপাশে থাকা **+ Add Product** বাটনে ক্লিক করলে **"Add New Product"** ফর্ম (Modal) ওপেন হবে।

---

## ৩. Product-এর তথ্য পূরণ করা

ফর্মে থাকা ফিল্ডগুলো নিচের নিয়ম অনুযায়ী পূরণ করুন (`*` চিহ্নিত ফিল্ডগুলো বাধ্যতামূলক):

### ক) Basic Information
* **Product Name \*** *(বাধ্যতামূলক)*: প্রোডাক্টের নাম লিখুন (যেমন: `Slim-Fit Cotton Crew in Waffle`)।
* **Brand / Label**: ড্রপডাউন থেকে ব্র্যান্ড সিলেক্ট করুন (ডিফল্ট: `Reshans Atelier`)।

### খ) Pricing (BDT ৳)
* **Price (BDT ৳) \*** *(বাধ্যতামূলক)*: প্রোডাক্টের বিক্রয়মূল্য লিখুন (ন্যূনতম `1`)।
* **Original Price (৳)**: আগের মূল্য বা রেগুলার প্রাইস লিখুন (ডিসকাউন্ট দেখানোর জন্য, ঐচ্ছিক)।
* **Discount Badge**: ডিসকাউন্ট ব্যাজ টেক্সট লিখুন (যেমন: `-15%` বা `-20%`, ঐচ্ছিক)।

### গ) Product Image \* *(বাধ্যতামূলক)*
1. **Upload Image to Cloudinary** বাটনে ক্লিক করুন।
2. কম্পিউটার বা মোবাইল থেকে একটি বৈধ ইমেজ ফাইল (PNG, JPG, WEBP ইত্যাদি) সিলেক্ট করুন।
3. ইমেজটি Cloudinary-তে আপলোড হওয়া পর্যন্ত অপেক্ষা করুন (`Uploading to Cloudinary...`)।
4. আপলোড শেষ হলে প্রিভিউ এবং `"Cloudinary Hosted Image"` লেখা দেখাবে।
   > **নোট:** ইমেজ আপলোড না করলে প্রোডাক্ট সেভ হবে না। লোকাল/স্ট্যাটিক ইমেজ পাথ সাপোর্ট করে না।

### ঘ) Fabric, Fit ও Sizes
* **Fabric / Material**: কাপড়ের ধরন সিলেক্ট করুন (`100% Cotton`, `Organic Linen`, `Pure Silk`, `Peruvian Alpaca & Wool`, `Denim Twill`, `Cashmere Blend`, `Cotton Waffle`, `Spandex Stretch`)।
* **Garment Fit**: ফিট সিলেক্ট করুন (`Regular Fit`, `Slim Fit`, `Relaxed Fit`, `Oversized`, `Tailored`)।
* **Available Sizes**: প্রোডাক্টের যে সাইজগুলো পাওয়া যাবে সেগুলোতে ক্লিক করে সিলেক্ট করুন (`XS`, `S`, `M`, `L`, `XL`, `XXL`)। ডিফল্টভাবে `S`, `M`, `L`, `XL` সিলেক্ট করা থাকে।

### ঙ) Stock ও Description
* **Stock Quantity**: কত পিস স্টকে আছে তা সংখ্যায় লিখুন (যেমন: `30`)। সংখ্যা `0`-এর বেশি হলে **Available in Stock** অটোমেটিক চেক হয়ে যাবে।
* **Available in Stock**: প্রোডাক্ট স্টকে থাকলে টিক দেওয়া রাখুন; স্টক শেষ হলে আনচেক করুন।
* **Product Description**: প্রোডাক্টের বিস্তারিত বিবরণ লিখুন।

### চ) Product Placement (সবচেয়ে গুরুত্বপূর্ণ) \*
এই সেকশনে ঠিক করা হয় প্রোডাক্টটি ওয়েবসাইটের কোন পেজ এবং কোন ক্যাটাগরিতে দেখাবে:
1. **Select Page \***: যেকোনো একটি পেজ সিলেক্ট করুন:
   * `Shop`
   * `Men`
   * `Reshan's She` (Women)
   * `Collections`
2. **Select Category \***: সিলেক্ট করা পেজের অধীনে থাকা ক্যাটাগরি ড্রপডাউন থেকে সঠিক ক্যাটাগরি বেছে নিন।
   > **নোট:** যদি নির্বাচিত পেজের জন্য কোনো ক্যাটাগরি না দেখায় (`No categories found for ...`), তাহলে আগে Sidebar-এর **Categories** ট্যাব থেকে ওই পেজের জন্য একটি Category তৈরি করে নিন।

---

## ৪. Product Save ও Publish করা

1. সব তথ্য ঠিকভাবে দেওয়া হলে নিচের ডানপাশে থাকা **Create Product** বাটনে ক্লিক করুন।
2. সফলভাবে তৈরি হলে `"Product "<নাম>" created successfully!"` নোটিফিকেশন দেখাবে এবং প্রোডাক্টটি সাথে সাথে Customer Storefront-এ লাইভ হয়ে যাবে।

---

## ৫. Product Edit, Stock Update বা Delete করা

* **Edit করতে:** Products টেবিলে নির্দিষ্ট প্রোডাক্টের ডানপাশের **Edit (পেন্সিল)** আইকনে ক্লিক করে তথ্য পরিবর্তন করে **Save Changes** দিন।
* **Delete করতে:** ডানপাশের **Delete (ডাস্টবিন)** আইকনে ক্লিক করে কনফার্ম করুন।
* **Filter ও Search:** উপরের সার্চ বক্স দিয়ে নাম বা SKU দিয়ে খোঁজা যাবে এবং `All Pages`, `All Categories`, `All Availability` ড্রপডাউন দিয়ে ফিল্টার করা যাবে।
