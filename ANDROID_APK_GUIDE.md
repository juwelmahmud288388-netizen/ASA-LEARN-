# ASA,LEARN — Android APK ও Play Store প্যাকেজ গাইড

> **দ্রষ্টব্য:** এই ওয়েব এডিটর পরিবেশে Android SDK / Java JDK না থাকায় এখান থেকে সরাসরি বাইনারি `.apk` কম্পাইল করা যায় না। তবে ওয়েবসাইটটির PWA ম্যানিফেস্ট, TWA কনফিগ (`twa-manifest.json`), `public/.well-known/assetlinks.json`, Vercel রুলস এবং অটোমেটেড বিল্ড ওয়ার্কফ্লো সম্পূর্ণ প্রস্তুত করে দেওয়া হয়েছে।

---

## পদ্ধতি ১: সবচেয়ে সহজ (কোডিং ছাড়াই PWABuilder দিয়ে ২ মিনিটে APK)

1. প্রথমে আপনার সর্বশেষ কোড **Vercel (`https://asa-learn-w.vercel.app/`)**-এ ডিপ্লয় করুন।
2. ব্রাউজারে **[https://www.pwabuilder.com](https://www.pwabuilder.com)** ওপেন করুন।
3. ইউআরএল বক্সে **`https://asa-learn-w.vercel.app/`** লিখে **Start** ক্লিক করুন।
4. **Package for stores → Android (Google Play / APK)** সিলেক্ট করুন:
   - **Package ID:** `app.asalearn.twa`
   - **App Name:** `ASA,LEARN`
   - **Host:** `asa-learn-w.vercel.app`
5. **Download Package** ক্লিক করলে একটি `.zip` ফাইল নামবে — এর ভেতরেই আপনার রেডি-টু-আপলোড **`.apk`** এবং Google Play Store-এর **`.aab`** ফাইল ও `assetlinks.json` পাবেন।

---

## পদ্ধতি ২: GitHub Actions দিয়ে অটো APK তৈরি (`.github/workflows/build-android-apk.yml`)

1. কোড GitHub রিপোজিটরিতে পুশ করুন।
2. GitHub-এ **Actions → Build Android APK & Play Store AAB → Run workflow** চাপুন।
3. কাজ শেষ হলে **Artifacts** থেকে `asa-learn-android-release` (`.apk` এবং `.aab`) ডাউনলোড করুন।
   *(Play Store-এ প্রোডাকশন রিলিজের জন্য GitHub Secrets-এ আপনার নিজের `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_PASSWORD` যোগ করে নেবেন।)*

---

## পদ্ধতি ৩: ওয়েবসাইটেই শিক্ষার্থীদের জন্য APK ডাউনলোড লিংক যুক্ত করা

আপনি `.apk` ফাইলটি তৈরি করার পর:
1. ফাইলটি `public/downloads/asa-learn.apk`-এ রাখুন (অথবা Google Drive / GitHub Releases-এ আপলোড করে ডিরেক্ট লিংক নিন)।
2. **Admin Portal → Contacts & Website** ট্যাবে গিয়ে **Android APK Download Link (Optional)** ঘরে লিংকটি (`যেমন: /downloads/asa-learn.apk`) এবং ভার্সন (`v1.0.0`) লিখে **Save Website Settings** চাপুন।
3. এখন শিক্ষার্থীরা ওয়েবসাইটের **Install App** বাটনে ক্লিক করলেই সরাসরি **Download APK** অপশন দেখতে পাবে।

---

## Google Play Console / Fullscreen TWA ভেরিফিকেশন (ঐচ্ছিক)

Play Store থেকে ইনস্টল করা অ্যাপে ব্রাউজার অ্যাড্রেস বার লুকাতে হলে:
1. আপনার Signing Key-এর **SHA-256 Fingerprint** নিন।
2. `public/.well-known/assetlinks.json` ফাইলে `REPLACE_WITH_YOUR_RELEASE_SHA256_FINGERPRINT` জায়গায় সেটি বসিয়ে Vercel-এ ডিপ্লয় করুন।
