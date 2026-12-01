/**
 * app.js - ระบบลงทะเบียนเพื่อดูปฏิทินกิจกรรมวิทยาลัยเทคนิคนางรอง
 * รายวิชา: 31901-2008 การพัฒนาซอฟต์แวร์รูปแบบเดฟออฟส์ (DevOps)
 *
 * รองรับการทำงาน 2 โหมดอัตโนมัติ:
 * 1. โหมดเชื่อมต่อฐานข้อมูลจริง (Supabase Cloud - PostgreSQL & Supabase Auth)
 *    โดยอ่านค่าจากไฟล์ .env (เมื่อรันผ่าน VS Code Live Server) หรือจากการตั้งค่าบนหน้าเว็บ
 * 2. โหมดจำลองการทำงาน (Demo Mode - LocalStorage)
 *    ทำงานอัตโนมัติเมื่อยังไม่ได้ตั้งค่าคีย์ในไฟล์ .env เพื่อให้ทดสอบระบบได้ครบทุกฟีเจอร์ทันที
 */

let supabaseClient = null;
let isSupabaseConnected = false;
let currentUserProfile = null;
let allActivities = [];

// สถานะเดือนและปีที่แสดงในตารางปฏิทิน
const todayDate = new Date();
let calendarYear = todayDate.getFullYear();
let calendarMonth = todayDate.getMonth();

// ค่าเชื่อมต่อเริ่มต้นแบบ Publishable Key (ปลอดภัยสำหรับฝั่งไคลเอนต์ภายใต้ RLS สำหรับใช้งานบน GitHub Pages ที่ไม่มีไฟล์ .env)
const DEFAULT_SUPABASE_CONFIG = {
    URL: 'https://qdzrtnkjninsgdiityuh.supabase.co',
    ANON_KEY: 'sb_publishable_AixpivyIPaDnTRtQ-NdiqA_ThVDrFXR'
};

// คีย์สำหรับเก็บข้อมูลจำลองใน LocalStorage
const STORAGE_KEYS = {
    CFG_URL: 'nrtc_supabase_url',
    CFG_KEY: 'nrtc_supabase_anon_key',
    DEMO_USERS: 'nrtc_demo_users',
    DEMO_SESSION: 'nrtc_demo_session',
    DEMO_ACTIVITIES: 'nrtc_demo_activities'
};

const THAI_MONTHS = [
    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
];

/* ============================================================================
   1. การเริ่มต้นระบบและโหลดค่าการเชื่อมต่อ Supabase (.env / LocalStorage)
   ============================================================================ */

document.addEventListener('DOMContentLoaded', async () => {
    await initSupabaseConnection();
    updateConnectionBanner();

    const pageType = document.body.getAttribute('data-page');
    if (pageType === 'auth') {
        await initAuthPage();
    } else if (pageType === 'calendar') {
        await initCalendarPage();
    }
});

/**
 * อ่านค่า SUPABASE_URL และ SUPABASE_ANON_KEY จากไฟล์ .env (เมื่อเปิดผ่าน Live Server)
 * หรือจากค่าที่ผู้ใช้ตั้งค่าไว้ในหน้าต่างตั้งค่า
 */
async function initSupabaseConnection() {
    let url = localStorage.getItem(STORAGE_KEYS.CFG_URL) || '';
    let anonKey = localStorage.getItem(STORAGE_KEYS.CFG_KEY) || '';

    // พยายามอ่านจากไฟล์ .env หากยังไม่มีค่าใน LocalStorage
    if (!url || !anonKey) {
        try {
            const response = await fetch('./.env', { cache: 'no-store' });
            if (response.ok) {
                const envText = await response.text();
                const parsed = parseEnvFile(envText);
                if (isValidSupabaseConfig(parsed.SUPABASE_URL, parsed.SUPABASE_ANON_KEY)) {
                    url = parsed.SUPABASE_URL;
                    anonKey = parsed.SUPABASE_ANON_KEY;
                }
            }
        } catch (_) {
            // กรณีเปิดผ่าน GitHub Pages หรือ file:// ที่ไม่มีไฟล์ .env
        }
    }

    // หากอยู่บน GitHub Pages (ไฟล์ .env ถูกยกเว้นใน .gitignore) ให้ใช้ค่า Publishable Key เริ่มต้นของโปรเจกต์
    if (!url || !anonKey) {
        url = DEFAULT_SUPABASE_CONFIG.URL;
        anonKey = DEFAULT_SUPABASE_CONFIG.ANON_KEY;
    }

    if (isValidSupabaseConfig(url, anonKey) && window.supabase) {
        try {
            supabaseClient = window.supabase.createClient(url.trim(), anonKey.trim());
            isSupabaseConnected = true;
        } catch (err) {
            console.error('ไม่สามารถสร้างการเชื่อมต่อ Supabase:', err);
            isSupabaseConnected = false;
        }
    } else {
        isSupabaseConnected = false;
        ensureDemoSeedData();
    }
}

function parseEnvFile(text) {
    const result = {};
    text.split(/\r?\n/).forEach(line => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) return;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx > 0) {
            const key = trimmed.slice(0, eqIdx).trim();
            const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
            result[key] = val;
        }
    });
    return result;
}

function isValidSupabaseConfig(url, key) {
    if (!url || !key) return false;
    if (url.includes('YOUR_SUPABASE') || url.includes('your-project-id')) return false;
    if (key.includes('YOUR_SUPABASE') || key.includes('your-anon-public-key')) return false;
    return url.startsWith('http://') || url.startsWith('https://');
}

function updateConnectionBanner() {
    const banner = document.getElementById('connectionBanner');
    const textEl = document.getElementById('connectionStatusText');
    const demoBox = document.getElementById('demoQuickBox');
    if (!banner || !textEl) return;

    if (isSupabaseConnected) {
        banner.classList.add('connected');
        textEl.textContent = '🟢 เชื่อมต่อฐานข้อมูลคลาวด์ Supabase (PostgreSQL & Auth) เรียบร้อยแล้ว';
        if (demoBox) demoBox.classList.add('hidden');
    } else {
        banner.classList.remove('connected');
        textEl.textContent = '🟡 โหมดจำลองฐานข้อมูล (Demo Mode) — ใส่ค่าในไฟล์ .env หรือกดปุ่มตั้งค่าเพื่อเชื่อม Supabase จริง';
        if (demoBox) demoBox.classList.remove('hidden');
    }
}

/* ============================================================================
   2. ข้อมูลเริ่มต้นสำหรับโหมดจำลอง (Demo Seed Data)
   ============================================================================ */

function formatDateISO(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

function ensureDemoSeedData() {
    if (!localStorage.getItem(STORAGE_KEYS.DEMO_ACTIVITIES)) {
        const initialActivities = [
            {
                id: 1,
                activity_name: 'โครงการปฐมนิเทศและพิธีไหว้ครู ประจำภาคเรียน',
                activity_date: formatDateISO(-9),
                location: 'หอประชุมใหญ่ วิทยาลัยเทคนิคนางรอง',
                description: 'กิจกรรมปฐมนิเทศนักเรียน นักศึกษาใหม่ และพิธีไหว้ครูเพื่อแสดงความกตัญญูกตเวทีต่อครูอาจารย์ พร้อมรับฟังนโยบายสถานศึกษา',
                status: 'เสร็จสิ้นแล้ว',
                category: 'กิจกรรมส่งเสริมคุณธรรม',
                created_at: new Date().toISOString()
            },
            {
                id: 2,
                activity_name: 'อบรมเชิงปฏิบัติการ DevOps & Cloud Computing สำหรับนักศึกษา ปวส.',
                activity_date: formatDateISO(0),
                location: 'ห้องปฏิบัติการคอมพิวเตอร์ อาคารเทคโนโลยีสารสนเทศ',
                description: 'ฝึกปฏิบัติการใช้ Git, GitHub, การเขียน Flowchart และการเชื่อมต่อฐานข้อมูล Supabase สำหรับนักศึกษา ปวส.',
                status: 'กำลังดำเนินการ',
                category: 'กิจกรรมวิชาการ',
                created_at: new Date().toISOString()
            },
            {
                id: 3,
                activity_name: 'การแข่งขันทักษะวิชาชีพและทักษะพื้นฐาน ระดับสถานศึกษา',
                activity_date: formatDateISO(5),
                location: 'อาคารปฏิบัติการทุกแผนกวิชา วิทยาลัยเทคนิคนางรอง',
                description: 'การคัดเลือกตัวแทนนักเรียน นักศึกษา เพื่อเข้าร่วมการแข่งขันทักษะวิชาชีพอาชีวศึกษาระดับจังหวัดและระดับภาคตะวันออกเฉียงเหนือ',
                status: 'กำลังจะจัดขึ้น',
                category: 'กิจกรรมวิชาการ',
                created_at: new Date().toISOString()
            },
            {
                id: 4,
                activity_name: 'มหกรรมกีฬาสีภายในต้านภัยยาเสพติด "นางรองเกมส์"',
                activity_date: formatDateISO(14),
                location: 'สนามกีฬากลาง วิทยาลัยเทคนิคนางรอง',
                description: 'กิจกรรมการแข่งขันกีฬาเชื่อมความสัมพันธ์ระหว่างแผนกวิชา ขบวนพาเหรด และการประกวดกองเชียร์',
                status: 'กำลังจะจัดขึ้น',
                category: 'กิจกรรมกีฬาและนันทนาการ',
                created_at: new Date().toISOString()
            },
            {
                id: 5,
                activity_name: 'นิทรรศการสิ่งประดิษฐ์ของคนรุ่นใหม่ และนวัตกรรมอาชีวศึกษา',
                activity_date: formatDateISO(22),
                location: 'โดมอเนกประสงค์ วิทยาลัยเทคนิคนางรอง',
                description: 'จัดแสดงผลงานโครงงานและสิ่งประดิษฐ์ของนักศึกษาระดับ ปวช. และ ปวส. จากทุกแผนกวิชา',
                status: 'กำลังจะจัดขึ้น',
                category: 'กิจกรรมวิชาการ',
                created_at: new Date().toISOString()
            }
        ];
        localStorage.setItem(STORAGE_KEYS.DEMO_ACTIVITIES, JSON.stringify(initialActivities));
    }

    if (!localStorage.getItem(STORAGE_KEYS.DEMO_USERS)) {
        const initialUsers = [
            {
                id: 'demo-student-01',
                student_or_staff_id: '67319010001',
                full_name: 'นายกิตติพงศ์ รักเรียน',
                department: 'เทคโนโลยีสารสนเทศ',
                email: 'student@nrtc.ac.th',
                password: 'password123',
                role: 'member'
            },
            {
                id: 'demo-admin-01',
                student_or_staff_id: 'STAFF-001',
                full_name: 'อ.ผู้ดูแลระบบ งานกิจกรรมนักเรียนนักศึกษา',
                department: 'ครูและบุคลากรทางการศึกษา',
                email: 'admin@nrtc.ac.th',
                password: 'password123',
                role: 'admin'
            }
        ];
        localStorage.setItem(STORAGE_KEYS.DEMO_USERS, JSON.stringify(initialUsers));
    }
}

/* ============================================================================
   3. ระบบยืนยันตัวตน (Register / Login / Session Check) สำหรับ index.html
   ============================================================================ */

async function initAuthPage() {
    // ตรวจสอบว่าเข้าสู่ระบบอยู่แล้วหรือไม่ หากเข้าสู่ระบบแล้วให้ไปหน้า calendar.html ทันที
    const existingUser = await getCurrentAuthenticatedUser();
    if (existingUser) {
        window.location.href = 'calendar.html';
        return;
    }

    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');

    if (loginForm) {
        loginForm.addEventListener('submit', handleLoginSubmit);
    }
    if (registerForm) {
        registerForm.addEventListener('submit', handleRegisterSubmit);
    }
}

function switchAuthTab(tab) {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const tabLoginBtn = document.getElementById('tabLoginBtn');
    const tabRegisterBtn = document.getElementById('tabRegisterBtn');
    hideAuthAlert();

    if (tab === 'login') {
        loginForm.classList.remove('hidden');
        registerForm.classList.add('hidden');
        tabLoginBtn.classList.add('active');
        tabRegisterBtn.classList.remove('active');
    } else {
        loginForm.classList.add('hidden');
        registerForm.classList.remove('hidden');
        tabLoginBtn.classList.remove('active');
        tabRegisterBtn.classList.add('active');
    }
}

function showAuthAlert(message, type = 'error') {
    const alertEl = document.getElementById('authAlert');
    if (!alertEl) return;
    alertEl.textContent = message;
    alertEl.className = `alert-box show ${type === 'success' ? 'alert-success' : 'alert-error'}`;
}

function hideAuthAlert() {
    const alertEl = document.getElementById('authAlert');
    if (alertEl) alertEl.className = 'alert-box';
}

/**
 * จัดการการลงทะเบียนผู้ใช้งานใหม่ (Register)
 */
async function handleRegisterSubmit(event) {
    event.preventDefault();
    hideAuthAlert();

    const studentOrStaffId = document.getElementById('regStudentId').value.trim();
    const department = document.getElementById('regDepartment').value;
    const fullName = document.getElementById('regFullName').value.trim();
    const email = document.getElementById('regEmail').value.trim().toLowerCase();
    const password = document.getElementById('regPassword').value;
    const role = document.getElementById('regRole').value;
    const submitBtn = document.getElementById('registerSubmitBtn');

    submitBtn.disabled = true;
    submitBtn.textContent = 'กำลังบันทึกข้อมูล...';

    try {
        if (isSupabaseConnected) {
            // สมัครสมาชิกผ่าน Supabase Auth พร้อมแนบข้อมูลโปรไฟล์ใน metadata
            const { data, error } = await supabaseClient.auth.signUp({
                email,
                password,
                options: {
                    data: {
                        student_or_staff_id: studentOrStaffId,
                        full_name: fullName,
                        department,
                        role
                    }
                }
            });

            if (error) throw error;

            // บันทึกลงตาราง public.users เพิ่มเติมกรณีมี session ทันที
            if (data.user && data.session) {
                await supabaseClient.from('users').upsert({
                    id: data.user.id,
                    student_or_staff_id: studentOrStaffId,
                    full_name: fullName,
                    department,
                    email,
                    role
                });
                window.location.href = 'calendar.html';
                return;
            }

            showAuthAlert('ลงทะเบียนสำเร็จ! กรุณาตรวจสอบอีเมลเพื่อยืนยันบัญชี (หรือเข้าสู่ระบบได้ทันทีหากปิด Confirm Email บน Supabase)', 'success');
            document.getElementById('registerForm').reset();
            setTimeout(() => switchAuthTab('login'), 1800);
        } else {
            // โหมดจำลอง (Demo Mode)
            const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.DEMO_USERS) || '[]');
            if (users.some(u => u.email === email)) {
                throw new Error('อีเมลนี้ถูกใช้ลงทะเบียนในระบบแล้ว กรุณาใช้อีเมลอื่นหรือเข้าสู่ระบบ');
            }

            const newUser = {
                id: 'user-' + Date.now(),
                student_or_staff_id: studentOrStaffId,
                full_name: fullName,
                department,
                email,
                password,
                role
            };
            users.push(newUser);
            localStorage.setItem(STORAGE_KEYS.DEMO_USERS, JSON.stringify(users));

            showAuthAlert('ลงทะเบียนสมาชิกสำเร็จ! กำลังนำเข้าสู่หน้าเข้าสู่ระบบ...', 'success');
            document.getElementById('loginEmail').value = email;
            document.getElementById('registerForm').reset();
            setTimeout(() => switchAuthTab('login'), 1000);
        }
    } catch (err) {
        showAuthAlert(translateAuthError(err.message));
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'ลงทะเบียนสมาชิกใหม่';
    }
}

/**
 * จัดการการเข้าสู่ระบบ (Login)
 */
async function handleLoginSubmit(event) {
    event.preventDefault();
    hideAuthAlert();

    const email = document.getElementById('loginEmail').value.trim().toLowerCase();
    const password = document.getElementById('loginPassword').value;
    const submitBtn = document.getElementById('loginSubmitBtn');

    submitBtn.disabled = true;
    submitBtn.textContent = 'กำลังตรวจสอบสิทธิ์...';

    try {
        if (isSupabaseConnected) {
            const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
            if (error) throw error;
            window.location.href = 'calendar.html';
        } else {
            const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.DEMO_USERS) || '[]');
            const matched = users.find(u => u.email === email && u.password === password);
            if (!matched) {
                throw new Error('อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง');
            }
            const sessionProfile = { ...matched };
            delete sessionProfile.password;
            localStorage.setItem(STORAGE_KEYS.DEMO_SESSION, JSON.stringify(sessionProfile));
            window.location.href = 'calendar.html';
        }
    } catch (err) {
        showAuthAlert(translateAuthError(err.message));
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'เข้าสู่ระบบดูปฏิทินกิจกรรม';
    }
}

function quickDemoLogin(roleType) {
    ensureDemoSeedData();
    const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.DEMO_USERS) || '[]');
    const target = users.find(u => u.role === roleType) || users[0];
    if (target) {
        const sessionProfile = { ...target };
        delete sessionProfile.password;
        localStorage.setItem(STORAGE_KEYS.DEMO_SESSION, JSON.stringify(sessionProfile));
        window.location.href = 'calendar.html';
    }
}

function translateAuthError(msg = '') {
    if (msg.includes('Invalid login credentials')) {
        return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง';
    }
    if (msg.includes('Email not confirmed')) {
        return 'กรุณายืนยันอีเมลในกล่องจดหมายของคุณก่อนเข้าสู่ระบบ (หรือปิด Confirm Email ใน Supabase Auth)';
    }
    if (msg.includes('User already registered')) {
        return 'อีเมลนี้เคยลงทะเบียนไว้แล้ว กรุณาเข้าสู่ระบบ';
    }
    return msg || 'เกิดข้อผิดพลาดในการดำเนินการ กรุณาลองใหม่อีกครั้ง';
}

/* ============================================================================
   4. การตรวจสอบสิทธิ์และดึงข้อมูลผู้ใช้ปัจจุบัน (Auth Guard)
   ============================================================================ */

async function getCurrentAuthenticatedUser() {
    if (isSupabaseConnected) {
        const { data: { session } } = await supabaseClient.auth.getSession();
        if (!session || !session.user) return null;

        const authUser = session.user;
        const meta = authUser.user_metadata || {};

        // ดึงข้อมูลเพิ่มเติมจากตาราง public.users
        const { data: profileRow } = await supabaseClient
            .from('users')
            .select('*')
            .eq('id', authUser.id)
            .maybeSingle();

        return {
            id: authUser.id,
            email: authUser.email,
            full_name: profileRow?.full_name || meta.full_name || authUser.email,
            student_or_staff_id: profileRow?.student_or_staff_id || meta.student_or_staff_id || '-',
            department: profileRow?.department || meta.department || 'ไม่ระบุแผนกวิชา',
            role: profileRow?.role || meta.role || 'member'
        };
    } else {
        const raw = localStorage.getItem(STORAGE_KEYS.DEMO_SESSION);
        return raw ? JSON.parse(raw) : null;
    }
}

async function handleLogout() {
    if (isSupabaseConnected) {
        await supabaseClient.auth.signOut();
    } else {
        localStorage.removeItem(STORAGE_KEYS.DEMO_SESSION);
    }
    window.location.href = 'index.html';
}

/* ============================================================================
   5. หน้าแสดงปฏิทินกิจกรรมและการจัดการข้อมูล (calendar.html)
   ============================================================================ */

async function initCalendarPage() {
    currentUserProfile = await getCurrentAuthenticatedUser();

    // ป้องกันการเข้าถึงโดยไม่เข้าสู่ระบบ (Redirect กลับหน้า index.html)
    if (!currentUserProfile) {
        window.location.href = 'index.html';
        return;
    }

    renderNavbarUser();

    const activityForm = document.getElementById('activityForm');
    if (activityForm) {
        activityForm.addEventListener('submit', handleSaveActivity);
    }

    await loadActivities();
}

function renderNavbarUser() {
    document.getElementById('navUserName').textContent = currentUserProfile.full_name;
    document.getElementById('navUserMeta').textContent =
        `รหัส: ${currentUserProfile.student_or_staff_id} | ${currentUserProfile.department}`;

    const roleBadge = document.getElementById('navRoleBadge');
    const btnAdd = document.getElementById('btnAddActivity');

    if (currentUserProfile.role === 'admin') {
        roleBadge.textContent = 'ผู้ดูแลระบบ (Admin)';
        roleBadge.classList.add('admin');
        btnAdd.classList.remove('hidden');
    } else {
        roleBadge.textContent = 'สมาชิก';
        roleBadge.classList.remove('admin');
        btnAdd.classList.add('hidden');
    }
}

/**
 * ดึงข้อมูลปฏิทินกิจกรรมจากฐานข้อมูล Supabase (ตาราง activities) หรือ LocalStorage
 */
async function loadActivities() {
    try {
        if (isSupabaseConnected) {
            const { data, error } = await supabaseClient
                .from('activities')
                .select('*')
                .order('activity_date', { ascending: true });

            if (error) throw error;
            allActivities = data || [];
        } else {
            ensureDemoSeedData();
            const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.DEMO_ACTIVITIES) || '[]');
            allActivities = raw.sort((a, b) => a.activity_date.localeCompare(b.activity_date));
        }

        updateStatistics();
        renderAllViews();
    } catch (err) {
        console.error('เกิดข้อผิดพลาดในการโหลดข้อมูลปฏิทินกิจกรรม:', err);
        alert('ไม่สามารถดึงข้อมูลกิจกรรมได้: ' + err.message);
    }
}

function updateStatistics() {
    document.getElementById('statTotal').textContent = allActivities.length;
    document.getElementById('statUpcoming').textContent =
        allActivities.filter(a => a.status === 'กำลังจะจัดขึ้น').length;
    document.getElementById('statOngoing').textContent =
        allActivities.filter(a => a.status === 'กำลังดำเนินการ').length;
    document.getElementById('statCompleted').textContent =
        allActivities.filter(a => a.status === 'เสร็จสิ้นแล้ว').length;
}

function getFilteredActivities() {
    const keyword = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
    const status = document.getElementById('statusFilter')?.value || 'all';

    return allActivities.filter(item => {
        const matchKeyword =
            !keyword ||
            (item.activity_name || '').toLowerCase().includes(keyword) ||
            (item.location || '').toLowerCase().includes(keyword) ||
            (item.description || '').toLowerCase().includes(keyword);

        const matchStatus = status === 'all' || item.status === status;
        return matchKeyword && matchStatus;
    });
}

function renderAllViews() {
    const filtered = getFilteredActivities();
    renderMonthlyCalendar(filtered);
    renderActivitiesList(filtered);
}

/* ============================================================================
   6. การวาดตารางปฏิทินรายเดือน (Monthly Calendar Grid)
   ============================================================================ */

function renderMonthlyCalendar(activities) {
    const monthLabel = document.getElementById('currentMonthLabel');
    const gridBody = document.getElementById('calendarGridBody');
    if (!monthLabel || !gridBody) return;

    const buddhistYear = calendarYear + 543;
    monthLabel.textContent = `📆 ${THAI_MONTHS[calendarMonth]} พ.ศ. ${buddhistYear}`;

    const firstDayOfMonth = new Date(calendarYear, calendarMonth, 1).getDay();
    const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
    const prevMonthDays = new Date(calendarYear, calendarMonth, 0).getDate();

    const todayStr = formatDateISO(0);
    let html = '';
    const totalCells = Math.ceil((firstDayOfMonth + daysInMonth) / 7) * 7;

    for (let i = 0; i < totalCells; i++) {
        let cellDay = 0;
        let isOtherMonth = false;
        let dateStr = '';

        if (i < firstDayOfMonth) {
            cellDay = prevMonthDays - firstDayOfMonth + i + 1;
            isOtherMonth = true;
        } else if (i >= firstDayOfMonth + daysInMonth) {
            cellDay = i - (firstDayOfMonth + daysInMonth) + 1;
            isOtherMonth = true;
        } else {
            cellDay = i - firstDayOfMonth + 1;
            const mm = String(calendarMonth + 1).padStart(2, '0');
            const dd = String(cellDay).padStart(2, '0');
            dateStr = `${calendarYear}-${mm}-${dd}`;
        }

        const isToday = !isOtherMonth && dateStr === todayStr;
        const dayEvents = isOtherMonth ? [] : activities.filter(a => a.activity_date === dateStr);

        const eventsHtml = dayEvents.map(ev => {
            let statusCls = '';
            if (ev.status === 'กำลังดำเนินการ') statusCls = 'status-ongoing';
            else if (ev.status === 'เสร็จสิ้นแล้ว') statusCls = 'status-done';

            return `<span class="cal-event-pill ${statusCls}" onclick="openDetailModal(${ev.id})" title="${escapeHtml(ev.activity_name)}">
                ${escapeHtml(ev.activity_name)}
            </span>`;
        }).join('');

        html += `
            <div class="calendar-cell ${isOtherMonth ? 'other-month' : ''} ${isToday ? 'today' : ''}">
                <div class="day-number">${cellDay}</div>
                ${eventsHtml}
            </div>
        `;
    }

    gridBody.innerHTML = html;
}

function changeMonth(delta) {
    calendarMonth += delta;
    if (calendarMonth < 0) {
        calendarMonth = 11;
        calendarYear--;
    } else if (calendarMonth > 11) {
        calendarMonth = 0;
        calendarYear++;
    }
    renderAllViews();
}

function goToToday() {
    const now = new Date();
    calendarYear = now.getFullYear();
    calendarMonth = now.getMonth();
    renderAllViews();
}

function setDisplayMode(mode) {
    const calSec = document.getElementById('calendarSection');
    const listSec = document.getElementById('listSection');
    document.getElementById('btnViewBoth').classList.toggle('active', mode === 'both');
    document.getElementById('btnViewCalendar').classList.toggle('active', mode === 'calendar');
    document.getElementById('btnViewList').classList.toggle('active', mode === 'list');

    calSec.classList.toggle('hidden', mode === 'list');
    listSec.classList.toggle('hidden', mode === 'calendar');
}

/* ============================================================================
   7. การแสดงรายการการ์ดกิจกรรมและหน้าต่างรายละเอียด
   ============================================================================ */

function renderActivitiesList(activities) {
    const container = document.getElementById('activitiesContainer');
    if (!container) return;

    if (activities.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <h4>ไม่พบข้อมูลปฏิทินกิจกรรมที่ค้นหา</h4>
                <p>ลองเปลี่ยนคำค้นหา หรือเลือกตัวกรองสถานะกิจกรรมอื่น</p>
            </div>
        `;
        return;
    }

    const isAdmin = currentUserProfile?.role === 'admin';

    container.innerHTML = activities.map(act => {
        const badgeCls = getStatusBadgeClass(act.status);
        const adminBtns = isAdmin ? `
            <div style="display:flex; gap:6px;">
                <button type="button" class="btn btn-secondary" style="padding:6px 12px; font-size:0.82rem;" onclick="openActivityFormModal(${act.id})">แก้ไข</button>
                <button type="button" class="btn btn-danger" style="padding:6px 12px; font-size:0.82rem;" onclick="handleDeleteActivity(${act.id})">ลบ</button>
            </div>
        ` : '';

        return `
            <article class="activity-card">
                <div>
                    <div class="activity-top">
                        <span class="date-badge">📅 ${formatThaiDate(act.activity_date)}</span>
                        <span class="status-badge ${badgeCls}">${escapeHtml(act.status || 'กำลังจะจัดขึ้น')}</span>
                    </div>
                    <h4>${escapeHtml(act.activity_name)}</h4>
                    <div class="activity-meta">
                        <span>📍 <strong>สถานที่:</strong> ${escapeHtml(act.location)}</span>
                        <span>🏷️ <strong>หมวดหมู่:</strong> ${escapeHtml(act.category || 'กิจกรรมสถานศึกษา')}</span>
                    </div>
                    <p class="activity-desc">${escapeHtml(act.description || 'ไม่มีรายละเอียดเพิ่มเติม')}</p>
                </div>
                <div class="activity-actions">
                    <button type="button" class="btn btn-secondary" style="padding:7px 14px; font-size:0.85rem;" onclick="openDetailModal(${act.id})">
                        ดูรายละเอียดงาน
                    </button>
                    ${adminBtns}
                </div>
            </article>
        `;
    }).join('');
}

function getStatusBadgeClass(status) {
    switch (status) {
        case 'กำลังดำเนินการ': return 'status-ongoing';
        case 'เสร็จสิ้นแล้ว': return 'status-completed';
        case 'เลื่อนการจัดงาน': return 'status-postponed';
        default: return 'status-upcoming';
    }
}

function formatThaiDate(isoDate) {
    if (!isoDate) return '-';
    const parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    const year = parseInt(parts[0], 10) + 543;
    const monthIndex = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    return `${day} ${THAI_MONTHS[monthIndex] || ''} ${year}`;
}

function openDetailModal(activityId) {
    const act = allActivities.find(a => Number(a.id) === Number(activityId));
    if (!act) return;

    document.getElementById('detailTitle').textContent = act.activity_name;
    document.getElementById('detailBody').innerHTML = `
        <div style="display:grid; gap:12px;">
            <div>
                <span class="status-badge ${getStatusBadgeClass(act.status)}">${escapeHtml(act.status || 'กำลังจะจัดขึ้น')}</span>
            </div>
            <p><strong>📅 วันที่จัดกิจกรรม:</strong> ${formatThaiDate(act.activity_date)}</p>
            <p><strong>📍 สถานที่จัดงาน:</strong> ${escapeHtml(act.location)}</p>
            <p><strong>🏷️ หมวดหมู่:</strong> ${escapeHtml(act.category || 'กิจกรรมสถานศึกษา')}</p>
            <div style="background:#f8fafc; border:1px solid var(--border); padding:14px; border-radius:10px; margin-top:4px;">
                <strong style="display:block; margin-bottom:6px;">📝 รายละเอียดการจัดกิจกรรม:</strong>
                <p style="white-space:pre-line; color:#334155;">${escapeHtml(act.description || 'ไม่มีรายละเอียดเพิ่มเติม')}</p>
            </div>
        </div>
    `;
    document.getElementById('detailModal').classList.add('open');
}

function closeDetailModal() {
    document.getElementById('detailModal').classList.remove('open');
}

/* ============================================================================
   8. การเพิ่ม แก้ไข และลบข้อมูลกิจกรรม (เฉพาะผู้ดูแลระบบ Admin)
   ============================================================================ */

function openActivityFormModal(activityId = null) {
    if (currentUserProfile?.role !== 'admin') return;

    const form = document.getElementById('activityForm');
    form.reset();

    if (activityId) {
        const act = allActivities.find(a => Number(a.id) === Number(activityId));
        if (!act) return;
        document.getElementById('activityModalTitle').textContent = '✏️ แก้ไขข้อมูลกิจกรรม';
        document.getElementById('actId').value = act.id;
        document.getElementById('actName').value = act.activity_name;
        document.getElementById('actDate').value = act.activity_date;
        document.getElementById('actStatus').value = act.status || 'กำลังจะจัดขึ้น';
        document.getElementById('actLocation').value = act.location;
        document.getElementById('actCategory').value = act.category || 'กิจกรรมวิชาการ';
        document.getElementById('actDescription').value = act.description || '';
    } else {
        document.getElementById('activityModalTitle').textContent = '➕ เพิ่มกิจกรรมใหม่';
        document.getElementById('actId').value = '';
        document.getElementById('actDate').value = formatDateISO(0);
    }

    document.getElementById('activityFormModal').classList.add('open');
}

function closeActivityFormModal() {
    document.getElementById('activityFormModal').classList.remove('open');
}

async function handleSaveActivity(event) {
    event.preventDefault();
    if (currentUserProfile?.role !== 'admin') return;

    const actId = document.getElementById('actId').value;
    const payload = {
        activity_name: document.getElementById('actName').value.trim(),
        activity_date: document.getElementById('actDate').value,
        status: document.getElementById('actStatus').value,
        location: document.getElementById('actLocation').value.trim(),
        category: document.getElementById('actCategory').value,
        description: document.getElementById('actDescription').value.trim()
    };

    const saveBtn = document.getElementById('saveActivityBtn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'กำลังบันทึก...';

    try {
        if (isSupabaseConnected) {
            if (actId) {
                const { error } = await supabaseClient
                    .from('activities')
                    .update(payload)
                    .eq('id', Number(actId));
                if (error) throw error;
            } else {
                const { error } = await supabaseClient
                    .from('activities')
                    .insert([{ ...payload, created_by: currentUserProfile.id }]);
                if (error) throw error;
            }
        } else {
            const list = JSON.parse(localStorage.getItem(STORAGE_KEYS.DEMO_ACTIVITIES) || '[]');
            if (actId) {
                const idx = list.findIndex(a => Number(a.id) === Number(actId));
                if (idx !== -1) {
                    list[idx] = { ...list[idx], ...payload };
                }
            } else {
                const nextId = list.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
                list.push({
                    id: nextId,
                    ...payload,
                    created_at: new Date().toISOString()
                });
            }
            localStorage.setItem(STORAGE_KEYS.DEMO_ACTIVITIES, JSON.stringify(list));
        }

        closeActivityFormModal();
        await loadActivities();
    } catch (err) {
        alert('บันทึกข้อมูลกิจกรรมไม่สำเร็จ: ' + err.message);
    } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = 'บันทึกข้อมูลกิจกรรม';
    }
}

async function handleDeleteActivity(activityId) {
    if (currentUserProfile?.role !== 'admin') return;
    if (!confirm('คุณต้องการลบรายการกิจกรรมนี้ออกจากปฏิทินใช่หรือไม่?')) return;

    try {
        if (isSupabaseConnected) {
            const { error } = await supabaseClient
                .from('activities')
                .delete()
                .eq('id', Number(activityId));
            if (error) throw error;
        } else {
            const list = JSON.parse(localStorage.getItem(STORAGE_KEYS.DEMO_ACTIVITIES) || '[]');
            const updated = list.filter(a => Number(a.id) !== Number(activityId));
            localStorage.setItem(STORAGE_KEYS.DEMO_ACTIVITIES, JSON.stringify(updated));
        }
        await loadActivities();
    } catch (err) {
        alert('ลบกิจกรรมไม่สำเร็จ: ' + err.message);
    }
}

/* ============================================================================
   9. หน้าต่างตั้งค่าการเชื่อมต่อ Supabase และฟังก์ชันช่วยเหลือ
   ============================================================================ */

function openConfigModal() {
    document.getElementById('cfgSupabaseUrl').value = localStorage.getItem(STORAGE_KEYS.CFG_URL) || '';
    document.getElementById('cfgSupabaseKey').value = localStorage.getItem(STORAGE_KEYS.CFG_KEY) || '';
    document.getElementById('configModal').classList.add('open');
}

function closeConfigModal() {
    document.getElementById('configModal').classList.remove('open');
}

function saveSupabaseConfig() {
    const url = document.getElementById('cfgSupabaseUrl').value.trim();
    const key = document.getElementById('cfgSupabaseKey').value.trim();

    if (!isValidSupabaseConfig(url, key)) {
        alert('กรุณากรอก Supabase Project URL (ขึ้นต้นด้วย https://) และ Anon Public Key ให้ถูกต้อง');
        return;
    }

    localStorage.setItem(STORAGE_KEYS.CFG_URL, url);
    localStorage.setItem(STORAGE_KEYS.CFG_KEY, key);
    window.location.reload();
}

function resetSupabaseConfig() {
    localStorage.removeItem(STORAGE_KEYS.CFG_URL);
    localStorage.removeItem(STORAGE_KEYS.CFG_KEY);
    window.location.reload();
}

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
