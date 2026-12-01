# ระบบลงทะเบียนเพื่อดูปฏิทินกิจกรรมวิทยาลัยเทคนิคนางรอง

**รายวิชา:** `31901-2008` การพัฒนาซอฟต์แวร์รูปแบบเดฟออฟส์ (DevOps)  
**ระดับชั้น:** ประกาศนียบัตรวิชาชีพชั้นสูง (ปวส.)  
**สถานศึกษา:** วิทยาลัยเทคนิคนางรอง (Nangrong Technical College)  
**🌐 เว็บไซต์ออนไลน์ (GitHub Pages):** [https://h3xtordd.github.io/nrtc-activity-calendar/](https://h3xtordd.github.io/nrtc-activity-calendar/)

---

## 1. คำอธิบายการทำงานของระบบเบื้องต้น

เว็บแอปพลิเคชัน **"ระบบลงทะเบียนเพื่อดูปฏิทินกิจกรรมวิทยาลัยเทคนิคนางรอง"** พัฒนาขึ้นเพื่อให้นักเรียน นักศึกษา และบุคลากรภายในสถานศึกษาสามารถลงทะเบียนสร้างบัญชีผู้ใช้งานและเข้าสู่ระบบยืนยันตัวตนก่อนเข้าดูตารางปฏิทินกิจกรรม รายละเอียดงาน สถานที่ และสถานะการจัดกิจกรรมของวิทยาลัยได้อย่างเป็นระบบและปลอดภัย

### คุณสมบัติหลักของระบบ
- **ระบบลงทะเบียนและเข้าสู่ระบบ (Register & Login):** เก็บข้อมูลรหัสนักศึกษา/บุคลากร ชื่อ-นามสกุล แผนกวิชา และอีเมล เชื่อมต่อระบบยืนยันตัวตนผ่าน **Supabase Auth**
- **การป้องกันสิทธิ์เข้าถึงข้อมูล (Route Guard & RLS):** ผู้ที่ยังไม่ได้เข้าสู่ระบบจะไม่สามารถเปิดหน้าปฏิทินกิจกรรม (`calendar.html`) ได้ และฐานข้อมูลตั้งค่านโยบาย **Row Level Security (RLS)** ให้อนุญาตเฉพาะผู้ใช้ที่ยืนยันตัวตนแล้วเท่านั้นที่อ่านข้อมูลกิจกรรมได้
- **ปฏิทินกิจกรรมและตัวกรองสถานะ:** รองรับทั้ง **มุมมองตารางปฏิทินรายเดือน** และ **มุมมองการ์ดรายการกิจกรรม** ค้นหาชื่อกิจกรรม/สถานที่ และกรองตามสถานะ (`กำลังจะจัดขึ้น`, `กำลังดำเนินการ`, `เสร็จสิ้นแล้ว`, `เลื่อนการจัดงาน`)
- **ระบบจัดการข้อมูลสำหรับผู้ดูแลระบบ (Admin CRUD):** ผู้ใช้ที่มีสิทธิ์ `admin` สามารถเพิ่ม แก้ไข และลบรายการกิจกรรมบนฐานข้อมูลได้โดยตรง
- **โหมดจำลองอัตโนมัติ (Demo Mode):** หากยังไม่ได้ตั้งค่าคีย์ในไฟล์ `.env` ระบบจะสลับเข้าสู่โหมดจำลองข้อมูลอัตโนมัติเพื่อให้ทดสอบการทำงานครบทุกขั้นตอนได้ทันที

---

## 2. ผังงานกระบวนการทำงานของระบบ (Flowchart)

![ผังงานระบบลงทะเบียนเพื่อดูปฏิทินกิจกรรมวิทยาลัยเทคนิคนางรอง](./assets/flowchart.png)

### ลิงก์ไฟล์ผังงาน draw.io (app.diagrams.net)
- 📄 **ไฟล์ต้นฉบับใน Repository:** [flowchart.drawio](./flowchart.drawio) *(สามารถดาวน์โหลดไปเปิดแก้ไขที่ https://app.diagrams.net/ ได้ทันที)*
- 🔗 **ลิงก์แชร์ไฟล์ draw.io แบบสาธารณะ (Anyone with the link can view):**  
  [เปิดดูผังงานบน Google Drive / draw.io](https://drive.google.com/file/d/1-UvIDlN28Dw0uDYZYCE7lJGU2vMfVnKK/view?usp=sharing) (https://drive.google.com/file/d/1-UvIDlN28Dw0uDYZYCE7lJGU2vMfVnKK/view?usp=sharing)

<details>
<summary>คลิกเพื่อดูผังงานรูปแบบ Mermaid บน GitHub</summary>

```mermaid
flowchart TD
    Start(["เริ่มต้นการทำงาน (Start)"]) --> Home["เข้าสู่หน้าแรกของระบบ (index.html)"]
    Home --> CheckSession{"เข้าสู่ระบบอยู่แล้วหรือไม่?"}
    CheckSession -- "เข้าสู่ระบบแล้ว (Yes)" --> Calendar["หน้าปฏิทินกิจกรรม (calendar.html)<br/>ดึงข้อมูลตาราง activities จาก Supabase มาแสดงผล"]
    CheckSession -- "ยังไม่เข้าสู่ระบบ (No)" --> HasAccount{"มีบัญชีผู้ใช้งานหรือยัง?"}
    HasAccount -- "ยังไม่มีบัญชี (No)" --> Register["กรอกข้อมูลลงทะเบียน (Register)<br/>รหัสนักศึกษา/บุคลากร, ชื่อ-สกุล, แผนกวิชา, อีเมล, รหัสผ่าน"]
    Register --> SaveUser["บันทึกข้อมูลลง Supabase Auth และตาราง users"]
    SaveUser --> Login["กรอกอีเมลและรหัสผ่านเพื่อเข้าสู่ระบบ (Login)"]
    HasAccount -- "มีบัญชีแล้ว (Yes)" --> Login
    Login --> VerifyAuth{"ตรวจสอบสิทธิ์กับ<br/>Supabase Auth ผ่านหรือไม่?"}
    VerifyAuth -- "ไม่ถูกต้อง (No)" --> AuthError["แจ้งเตือนข้อมูลไม่ถูกต้อง"]
    AuthError --> Login
    VerifyAuth -- "ถูกต้อง (Yes)" --> Calendar
    SupabaseDB[("ฐานข้อมูล Supabase<br/>ตาราง users & activities (RLS)")] <--> Calendar
    Calendar --> IsAdmin{"เป็นผู้ดูแลระบบ (Admin)<br/>และต้องการเพิ่ม/แก้ไขกิจกรรม?"}
    IsAdmin -- "ใช่ (Admin)" --> AdminCRUD["เพิ่ม / แก้ไข / ลบ ข้อมูลกิจกรรม"]
    AdminCRUD --> SupabaseDB
    IsAdmin -- "ไม่ / ใช้งานเสร็จสิ้น" --> Logout["กดปุ่มออกจากระบบ (Logout)"]
    Logout --> EndNode(["สิ้นสุดการทำงาน (End)"])
```

</details>

---

## 3. โครงสร้างตารางฐานข้อมูลใน Supabase

โปรเจกต์ใช้ฐานข้อมูล **PostgreSQL** ร่วมกับ **Supabase Auth** โดยมีสคริปต์สร้างตารางและตั้งค่า RLS พร้อมใช้งานอยู่ในไฟล์ [`supabase_setup.sql`](./supabase_setup.sql)

### 3.1 ตารางข้อมูลผู้ลงทะเบียน (`public.users`)
เชื่อมโยงกับ `auth.users` ของ Supabase Auth อัตโนมัติผ่าน Database Trigger

| ชื่อคอลัมน์ (Column) | ชนิดข้อมูล (Type) | คำอธิบาย |
| :--- | :--- | :--- |
| `id` | `UUID (PK, FK)` | รหัสอ้างอิงผู้ใช้ เชื่อมกับ `auth.users(id)` |
| `student_or_staff_id` | `TEXT` | รหัสประจำตัวนักศึกษา หรือรหัสบุคลากร |
| `full_name` | `TEXT` | ชื่อ - นามสกุลผู้ลงทะเบียน |
| `department` | `TEXT` | แผนกวิชา / ฝ่ายงานสังกัด |
| `email` | `TEXT (UNIQUE)` | อีเมลสำหรับเข้าสู่ระบบ |
| `role` | `TEXT` | สิทธิ์ผู้ใช้งาน (`member` = สมาชิกทั่วไป, `admin` = ผู้ดูแลระบบ) |
| `created_at` | `TIMESTAMPTZ` | วันและเวลาที่ลงทะเบียน |

### 3.2 ตารางปฏิทินกิจกรรม (`public.activities`)

| ชื่อคอลัมน์ (Column) | ชนิดข้อมูล (Type) | คำอธิบาย |
| :--- | :--- | :--- |
| `id` | `BIGINT (PK)` | รหัสลำดับกิจกรรม (สร้างอัตโนมัติ) |
| `activity_name` | `TEXT` | ชื่อกิจกรรม / โครงการ |
| `activity_date` | `DATE` | วันที่จัดกิจกรรม |
| `location` | `TEXT` | สถานที่จัดกิจกรรม |
| `description` | `TEXT` | รายละเอียดการจัดงาน |
| `status` | `TEXT` | สถานะกิจกรรม (`กำลังจะจัดขึ้น`, `กำลังดำเนินการ`, `เสร็จสิ้นแล้ว`, `เลื่อนการจัดงาน`) |
| `category` | `TEXT` | หมวดหมู่กิจกรรม |
| `created_at` | `TIMESTAMPTZ` | วันและเวลาที่สร้างรายการ |

### 3.3 นโยบายความปลอดภัย (Row Level Security - RLS)
- **SELECT บน `activities`:** อนุญาตเฉพาะผู้ใช้ที่เข้าสู่ระบบแล้ว (`TO authenticated`) เท่านั้นที่สามารถอ่านข้อมูลปฏิทินกิจกรรมได้
- **INSERT / UPDATE / DELETE บน `activities`:** อนุญาตเฉพาะผู้ใช้ที่มีบทบาทเป็นผู้ดูแลระบบ (`users.role = 'admin'`)

---

## 4. โครงสร้างไฟล์ภายในโปรเจกต์

```text
├── assets/
│   └── flowchart.png       # รูปภาพผังงานการทำงานของระบบ
├── index.html              # หน้าแรกสำหรับลงทะเบียน (Register) และเข้าสู่ระบบ (Login)
├── calendar.html           # หน้าแสดงปฏิทินกิจกรรม (เข้าได้เฉพาะผู้ที่เข้าสู่ระบบแล้ว)
├── style.css               # ไฟล์ตกแต่งส่วนติดต่อผู้ใช้งาน (Responsive Design)
├── app.js                  # คำสั่งเชื่อมต่อ Supabase จัดการสิทธิ์ และดึง/จัดการข้อมูลกิจกรรม
├── supabase_setup.sql      # คำสั่ง SQL สร้างตาราง ตั้งค่า RLS และข้อมูลกิจกรรมตัวอย่าง
├── flowchart.drawio        # ไฟล์ผังงานต้นฉบับสำหรับเปิดใน app.diagrams.net
├── .env.example            # ตัวอย่างไฟล์ตั้งค่า Project URL และ Anon Key
├── .env                    # ไฟล์เก็บค่าเชื่อมต่อจริง (ถูกยกเว้นไม่ส่งขึ้น GitHub ด้วย .gitignore)
├── .gitignore              # รายชื่อไฟล์ที่ไม่ส่งขึ้น GitHub (.env, node_modules/)
└── README.md               # เอกสารอธิบายโครงงานและคู่มือการใช้งาน
```

---

## 5. วิธีเปิดใช้งานและติดตั้งระบบเบื้องต้น

### ขั้นตอนที่ 1: เตรียมฐานข้อมูลบน Supabase
1. เข้าไปที่ [https://supabase.com/](https://supabase.com/) และสร้างโปรเจกต์ใหม่ (New Project)
2. ไปที่เมนู **SQL Editor** คัดลอกคำสั่งทั้งหมดจากไฟล์ [`supabase_setup.sql`](./supabase_setup.sql) ไปวางแล้วกดปุ่ม **Run**
3. *(แนะนำสำหรับการทดสอบ)* ไปที่เมนู **Authentication > Providers > Email** สามารถปิดตัวเลือก **Confirm email** เพื่อให้สมัครสมาชิกแล้วเข้าสู่ระบบได้ทันทีโดยไม่ต้องรอยืนยันลิงก์ในอีเมล
4. ไปที่เมนู **Project Settings > API** แล้วคัดลอกค่า **Project URL** และ **anon public key**

### ขั้นตอนที่ 2: ตั้งค่าไฟล์ `.env` และรันระบบบน VS Code
1. เปิดโฟลเดอร์โปรเจกต์ด้วยโปรแกรม **Visual Studio Code (VS Code)**
2. เปิดไฟล์ `.env` แล้วนำค่าที่ได้จาก Supabase มาใส่:
   ```env
   SUPABASE_URL=https://your-project-id.supabase.co
   SUPABASE_ANON_KEY=your-anon-public-key
   ```
3. ติดตั้งส่วนเสริม **Live Server** ใน VS Code จากนั้นคลิกขวาที่ไฟล์ `index.html` แล้วเลือก **Open with Live Server** *(หรือกดปุ่ม "ตั้งค่า Supabase URL / Key" บนแถบด้านบนของหน้าเว็บเพื่อใส่คีย์ได้เช่นกัน)*
4. ทดสอบสมัครสมาชิก เข้าสู่ระบบ ดูตารางปฏิทินกิจกรรม และออกจากระบบ

### ขั้นตอนที่ 3: การส่งโค้ดขึ้นสู่ GitHub
สร้าง Repository ใหม่บน GitHub จากนั้นเปิด Terminal ใน VS Code แล้วรันคำสั่งเชื่อมต่อและส่งโค้ดขึ้นสู่คลังเก็บโค้ด:

```bash
git remote add origin https://github.com/h3xtordd/nrtc-activity-calendar.git
git branch -M main
git push -u origin main
```
