import { storeStudentPhoto } from "./photo-storage.js";
/* =========================================================
   REHAAN COMPUTERS
   MAIN WEBSITE + FIREBASE + ADMIN
========================================================= */

import {
    initializeApp,
    getApps
} from "https://www.gstatic.com/firebasejs/12.2.1/firebase-app.js";

import {
    getAuth,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
    createUserWithEmailAndPassword
} from "https://www.gstatic.com/firebasejs/12.2.1/firebase-auth.js";

import {
    getFirestore,
    collection,
    addDoc,
    getDocs,
    doc,
    getDoc,
    deleteDoc,
    updateDoc,
    query,
    orderBy
} from "https://www.gstatic.com/firebasejs/12.2.1/firebase-firestore.js";


/* =========================================================
   FIREBASE CONFIG
========================================================= */

const firebaseConfig = {
    apiKey: "AIzaSyBXRQvUZBPP_E3Q0SZBYTsOc6sfzAEiqpE",
    authDomain: "rehaan-computers.firebaseapp.com",
    projectId: "rehaan-computers",
    storageBucket: "rehaan-computers.firebasestorage.app",
    messagingSenderId: "292017935720",
    appId: "1:292017935720:web:d767adbf23823fbf5c72dd"
};


const app = initializeApp(firebaseConfig);

const auth = getAuth(app);

const db = getFirestore(app);


/* =========================================================
   EMAILJS
========================================================= */

const EMAILJS_PUBLIC_KEY = "YRae0-hRcye59NaRL";
const EMAILJS_SERVICE_ID = "service_52jdh14";

const EMAILJS_ADMIN_TEMPLATE = "template_ubj4sw3";
const EMAILJS_APPLICANT_TEMPLATE = "template_ka7zy85";

const EMAILJS_APPROVAL_TEMPLATE = "template_rehaan_approval";

const UPI_ID = "rehaancomputers@upi";
const ADMISSION_FEE = 100;

const PAYMENTS_API_BASE = "https://rehaan-razorpay-live.daraashiq9055.workers.dev";
const PENDING_STORAGE_KEY = "rehaan-pending-admission";


if (window.emailjs) {
    emailjs.init({
        publicKey: EMAILJS_PUBLIC_KEY
    });
}


/* =========================================================
   COURSE DATA
========================================================= */

const courses = [

    {
        title: "One Year Computer Diploma Course",
        img: "assets/excel-sheet.jpg",

        subtitle:
            "Basic to Advanced Computer Skills",

        duration:
            "1 Year",

        level:
            "Beginner → Advanced",

        certificate:
            "Professional Certificate",

        category:
            "Computer Diploma",

        overview:
            "A complete computer diploma designed to build strong fundamentals and practical computer skills from beginner to advanced level.",

        learn: [
            "Computer Fundamentals",
            "Windows & File Management",
            "MS Word",
            "MS Excel",
            "MS PowerPoint",
            "Internet & Email",
            "Typing Practice",
            "Tally Prime",
            "GST Basics"
        ],

        practical:
            "Students practice office documents, spreadsheets, presentations, typing, accounting tasks and everyday computer operations.",

        who:
            "Students, beginners and learners who want a complete computer foundation.",

        skills: [
            "Office Productivity",
            "Accounting Basics",
            "Typing",
            "Digital Skills",
            "Practical Computer Work"
        ]
    },


    {
        title: "Six Month Computer Certificate Course",
        img: "assets/word-doc.jpg",

        subtitle:
            "Get Certified • Boost Your Profile",

        duration:
            "6 Months",

        level:
            "Beginner → Intermediate",

        certificate:
            "Professional Certificate",

        category:
            "Computer Certificate",

        overview:
            "A practical six-month certificate course covering the most useful computer and office productivity skills.",

        learn: [
            "Computer Fundamentals",
            "MS Word",
            "MS Excel",
            "PowerPoint",
            "Internet",
            "Email",
            "Typing",
            "Office Productivity"
        ],

        practical:
            "Practice documents, spreadsheets, presentations, typing, internet tasks and everyday office work.",

        who:
            "Students and beginners who want practical computer skills with a structured learning path.",

        skills: [
            "Office Skills",
            "Typing",
            "Internet Skills",
            "Document Creation",
            "Digital Productivity"
        ]
    },


    {
        title: "Three Month Computer Certificate Course",
        img: "assets/excel-desk.jpg",

        subtitle:
            "Learn Fast • Gain Skills",

        duration:
            "3 Months",

        level:
            "Beginner",

        certificate:
            "Professional Certificate",

        category:
            "Computer Certificate",

        overview:
            "A short practical course focused on essential computer skills for beginners.",

        learn: [
            "Computer Basics",
            "MS Word",
            "MS Excel",
            "PowerPoint",
            "Internet",
            "Email",
            "Typing Practice"
        ],

        practical:
            "Practice documents, spreadsheets, presentations, typing and basic internet tasks.",

        who:
            "Beginners who want essential computer skills within a short learning period.",

        skills: [
            "Computer Basics",
            "MS Office",
            "Typing",
            "Internet",
            "Email"
        ]
    },


    {
        title: "Typing Diploma Course",
        img: "assets/typing-keys.jpg",

        subtitle:
            "Typing Speed & Accuracy",

        duration:
            "Flexible",

        level:
            "Beginner → Advanced",

        certificate:
            "Typing Diploma",

        category:
            "Typing",

        overview:
            "A focused typing course designed to improve keyboard familiarity, speed and typing accuracy through regular practice.",

        learn: [
            "English Typing",
            "Typing Accuracy",
            "Speed Development",
            "Daily Practice",
            "Keyboard Familiarity"
        ],

        practical:
            "Regular typing exercises are used to build speed, accuracy and confidence.",

        who:
            "Students, job seekers and anyone who wants to improve typing skills.",

        skills: [
            "Typing Speed",
            "Typing Accuracy",
            "Keyboard Skills",
            "Computer Confidence"
        ]
    },


    {
        title: "Tally Prime with GST — Detailed Course",
        img: "assets/tally-prime.jpg",
        subtitle: "Complete Accounting & GST Training",
        duration: "3 Months",
        level: "Beginner → Job-Ready",
        certificate: "Professional Certificate",
        category: "Accounting",
        overview:
            "Our most detailed accounting programme — from Tally Prime basics to GST invoicing, inventory, payroll and final accounts, taught module by module on live company data.",
        syllabus: [
            { module: "1. Accounting Foundations", items: [
                "Computer basics for accountants",
                "Accounting terms, ledgers & the three golden rules",
                "Tally Prime interface, menus & data-entry speed" ] },
            { module: "2. Company Setup", items: [
                "Company creation, alteration & security control",
                "Groups, ledgers & master creation",
                "Opening balances & F11 features" ] },
            { module: "3. Vouchers — All Types", items: [
                "Receipt, Payment, Contra & Journal",
                "Purchase, Sales, Debit & Credit Notes",
                "Order processing, inventory vouchers & shortcut keys" ] },
            { module: "4. Inventory Management", items: [
                "Stock groups, stock items & units",
                "Godowns, batching & manufacturing dates",
                "Purchase orders, re-order levels & stock reports" ] },
            { module: "5. GST Accounting", items: [
                "GST concepts, registration & HSN/SAC codes",
                "CGST / SGST / IGST vouchers & tax invoices",
                "Credit notes, advances & e-way bill basics",
                "GSTR-1 & GSTR-3B preparation practice" ] },
            { module: "6. Payroll & TDS", items: [
                "Employees, pays, earnings & deductions",
                "Payroll register & salary vouchers",
                "TDS basics & deduction entries" ] },
            { module: "7. Final Accounts & Reports", items: [
                "Day book, ledger, trial balance & journals",
                "Balance sheet & profit/loss analysis",
                "Cash flow, ratio analysis & interest calc",
                "Backup, restore, export to Excel & printing" ] }
        ],
        learn: [
            "Company Setup",
            "All Voucher Types",
            "Inventory & GST",
            "Payroll & TDS",
            "Final Accounts",
            "Reports, Backup & Excel Export"
        ],
        practical:
            "Students create their own company and complete billing sets, GST return practice, a full payroll month and final accounts on real business data.",
        who:
            "Students, graduates, shopkeepers and anyone aiming for an accounting or computer-operator job.",
        skills: [
            "Vouchers",
            "GST Invoicing",
            "Inventory",
            "Payroll",
            "Final Accounts",
            "GSTR-1 & 3B"
        ]
    },


    {
        title: "Crash Computer Course",
        img: "assets/tally-prime.jpg",

        subtitle:
            "Accounts • Design • Office Work",

        duration:
            "Short Term",

        level:
            "Beginner → Intermediate",

        certificate:
            "Course Certificate",

        category:
            "Crash Course",

        overview:
            "A short job-oriented computer course covering accounting, GST, design and office-related practical work.",

        learn: [
            "Tally Prime",
            "GST",
            "Photoshop",
            "InPage",
            "Office Work",
            "Practical Tasks"
        ],

        practical:
            "Students practice accounting, GST, design and office-related exercises.",

        who:
            "Learners who want practical job-oriented computer skills in a shorter period.",

        skills: [
            "Tally Prime",
            "GST Basics",
            "Graphic Design",
            "InPage",
            "Office Work"
        ]
    },


    {
        title: "Marg ERP 9 Course",
        img: "assets/marg-erp.jpg",

        subtitle:
            "Tally + Inventory + Business Solutions",

        duration:
            "Flexible",

        level:
            "Beginner → Intermediate",

        certificate:
            "Course Certificate",

        category:
            "ERP / Accounting",

        overview:
            "A practical ERP course covering accounting, inventory, billing and business management using Marg ERP 9.",

        learn: [
            "Marg ERP 9",
            "Accounting",
            "Inventory",
            "Billing",
            "Business Management",
            "Practical Work"
        ],

        practical:
            "Practice accounting, inventory, billing and business ERP operations.",

        who:
            "Students, business learners and anyone interested in accounting or inventory work.",

        skills: [
            "ERP Operations",
            "Accounting",
            "Inventory",
            "Billing",
            "Business Management"
        ]
    }

];


/* =========================================================
   HELPERS
========================================================= */

function getElement(id) {
    return document.getElementById(id);
}


function showElement(element) {
    if (element) {
        element.style.display = "";
    }
}


function hideElement(element) {
    if (element) {
        element.style.display = "none";
    }
}


function escapeHTML(value) {

    if (value === null || value === undefined) {
        return "";
    }

    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}


function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        String(email).trim()
    );
}


function isValidPhone(phone) {
    return /^\d{10}$/.test(
        String(phone).trim()
    );
}


function formatDate(value) {

    if (!value) {
        return "—";
    }

    if (value && typeof value === "object") {

        if (typeof value.toDate === "function") {
            value = value.toDate();
        } else if (typeof value.seconds === "number") {
            value = value.seconds * 1000 + (value.nanoseconds || 0) / 1e6;
        }

    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short"
    });
}


function showFormMessage(type, message) {

    const box = getElement("applicationMessage");

    if (!box) {
        return;
    }

    box.className = `form-message ${type}`;

    box.textContent = message;

    box.style.display = "block";
}


/* =========================================================
   MOBILE NAVIGATION
========================================================= */

function initMobileNavigation() {

    const menuButton = getElement("mobileMenuBtn");
    const navMenu = getElement("navMenu");

    if (!menuButton || !navMenu) {
        return;
    }


    menuButton.addEventListener("click", () => {

        const isOpen =
            navMenu.classList.toggle("open");

        menuButton.setAttribute(
            "aria-expanded",
            String(isOpen)
        );

        menuButton.setAttribute(
            "aria-label",
            isOpen ? "Close menu" : "Open menu"
        );

    });


    navMenu.querySelectorAll("a").forEach(link => {

        link.addEventListener("click", () => {

            navMenu.classList.remove("open");

            menuButton.setAttribute(
                "aria-expanded",
                "false"
            );

            menuButton.setAttribute(
                "aria-label",
                "Open menu"
            );

        });

    });

}


/* =========================================================
   NAV ACTIVE SECTION
========================================================= */

function initNavigationHighlight() {

    const navLinks =
        [...document.querySelectorAll(".nav-menu a")];

    if (!navLinks.length) {
        return;
    }


    const sections = [
        ...document.querySelectorAll(
            "main section[id]"
        )
    ];


    const observer = new IntersectionObserver(
        entries => {

            entries.forEach(entry => {

                if (!entry.isIntersecting) {
                    return;
                }

                navLinks.forEach(link => {

                    link.classList.toggle(
                        "active",
                        link.getAttribute("href") ===
                        `#${entry.target.id}`
                    );

                });

            });

        },
        {
            rootMargin: "-35% 0px -55% 0px"
        }
    );


    sections.forEach(section => {
        observer.observe(section);
    });

}


/* =========================================================
   COURSE GRID
========================================================= */

function renderCourseGrid() {

    const grid = getElement("courseGrid");

    if (!grid) {
        return;
    }


    grid.innerHTML = courses.map(
        (course, index) => {

            return `
                <article class="course-card reveal">
                    ${
                        course.img
                            ? `<div class="course-thumb" style="background-image:url('${course.img}')" aria-hidden="true"></div>`
                            : ""
                    }


                    ${
                        index === 0
                            ? '<span class="course-badge">Most Popular</span>'
                            : ""
                    }

                    <div class="course-number">
                        COURSE ${String(index + 1).padStart(2, "0")}
                    </div>

                    <div>
                        <span class="course-category">
                            ${escapeHTML(course.category)}
                        </span>
                    </div>

                    <div class="course-content">

                        <h3>
                            ${escapeHTML(course.title)}
                        </h3>

                        <p>
                            ${escapeHTML(course.overview)}
                        </p>

                        <div class="course-chips">
                            <span>${escapeHTML(course.duration)}</span>
                            <span>${escapeHTML(course.level)}</span>
                            <span>${escapeHTML(course.certificate)}</span>
                        </div>

                        <p class="course-start">
                            Admission fee <b>₹100</b> — Morning, Afternoon &amp; Evening batches
                        </p>

                    </div>

                    <div class="course-card-footer">

                        <strong class="course-fee">Explore Course</strong>

                        <div class="course-card-actions">

                            <button
                                type="button"
                                class="course-detail-btn"
                                data-course-index="${index}">
                                View Details
                            </button>

                            <button
                                type="button"
                                class="course-apply-btn"
                                data-apply-index="${index}">
                                Apply Now
                            </button>

                        </div>

                    </div>

                </article>
            `;

        }
    ).join("");


    grid.querySelectorAll(
        ".course-detail-btn"
    ).forEach(button => {

        button.addEventListener("click", () => {

            const index =
                Number(button.dataset.courseIndex);

            openCourseModal(index);

        });

    });


    grid.querySelectorAll(
        ".course-apply-btn"
    ).forEach(button => {

        button.addEventListener("click", () => {

            const index =
                Number(button.dataset.applyIndex);

            selectCourseForApplication(index);

        });

    });

}


/*
 * Pre-fill the admission form with a course and
 * bring the applicant to the form. Shared by the
 * course cards and the course modal.
 */

function selectCourseForApplication(index) {

    const course = courses[index];

    if (!course) {
        return;
    }


    const select =
        getElement("coursePreference");

    if (select) {

        select.value = course.title;

        select.classList.remove("flash");

        void select.offsetWidth;

        select.classList.add("flash");

        select.addEventListener(
            "animationend",
            () => select.classList.remove("flash"),
            { once: true }
        );

    }


    closeCourseModal();


    const admission =
        getElement("admission");

    if (admission) {

        admission.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

    }

}


/* =========================================================
   COURSE SELECT
========================================================= */

function populateCourseSelect() {

    const select =
        getElement("coursePreference");

    if (!select) {
        return;
    }


    /*
       Important:
       Only this select is populated.
       Qualification is NEVER overwritten.
    */

    select.innerHTML = `
        <option value="">
            Select Course
        </option>
    `;


    courses.forEach(course => {

        const option =
            document.createElement("option");

        option.value = course.title;

        option.textContent =
            course.title;

        select.appendChild(option);

    });

}


/* =========================================================
   COURSE MODAL
========================================================= */

let currentCourseIndex = 0;


function openCourseModal(index) {

    const modal = getElement("courseModal");

    if (!modal) {
        return;
    }


    if (
        index < 0 ||
        index >= courses.length
    ) {
        index = 0;
    }


    currentCourseIndex = index;

    updateCourseModal();

    modal.classList.add("active");

    modal.setAttribute(
        "aria-hidden",
        "false"
    );

    document.body.classList.add("modal-open");

}


function closeCourseModal() {

    const modal = getElement("courseModal");

    if (!modal) {
        return;
    }


    modal.classList.remove("active");

    modal.setAttribute(
        "aria-hidden",
        "true"
    );

    document.body.classList.remove("modal-open");

}


function updateCourseModal() {

    const course =
        courses[currentCourseIndex];

    if (!course) {
        return;
    }


    const number =
        getElement("detailNumber");

    const category =
        getElement("detailCategory");

    const counter =
        getElement("courseCounter");

    const title =
        getElement("detailTitle");

    const subtitle =
        getElement("detailSubtitle");

    const overview =
        getElement("detailOverview");

    const learn =
        getElement("detailLearn");

    const practical =
        getElement("detailPractical");

    const who =
        getElement("detailWho");

    const skills =
        getElement("detailSkills");

    const duration =
        getElement("detailDuration");

    const level =
        getElement("detailLevel");

    const certificate =
        getElement("detailCertificate");


    if (number) {
        number.textContent =
            `COURSE ${String(currentCourseIndex + 1).padStart(2, "0")}`;
    }


    if (category) {
        category.textContent =
            course.category;
    }


    if (counter) {
        counter.textContent =
            `${currentCourseIndex + 1} / ${courses.length}`;
    }


    if (title) {
        title.textContent =
            course.title;
    }


    if (subtitle) {
        subtitle.textContent =
            course.subtitle;
    }


    if (overview) {
        overview.textContent =
            course.overview;
    }


    if (learn) {

        learn.innerHTML =
            course.learn.map(
                item => `<li>${escapeHTML(item)}</li>`
            ).join("");

    }


    const syllabusBox =
        getElement("detailSyllabus");

    if (syllabusBox) {

        syllabusBox.innerHTML =
            (course.syllabus || [])
                .map(
                    section => `
                        <div class="syllabus-module">
                            <h5>${escapeHTML(section.module)}</h5>
                            <ul>
                                ${section.items.map(item => `<li>${escapeHTML(item)}</li>`).join("")}
                            </ul>
                        </div>
                    `
                )
                .join("");

    }


    if (practical) {
        practical.textContent =
            course.practical;
    }


    if (who) {
        who.textContent =
            course.who;
    }


    if (skills) {

        skills.innerHTML =
            course.skills.map(
                item => `
                    <span>
                        ${escapeHTML(item)}
                    </span>
                `
            ).join("");

    }


    if (duration) {
        duration.textContent =
            course.duration;
    }


    if (level) {
        level.textContent =
            course.level;
    }


    if (certificate) {
        certificate.textContent =
            course.certificate;
    }

}


function initCourseModal() {

    const closeButton =
        getElement("courseModalClose");

    const overlay =
        getElement("courseModalOverlay");

    const previous =
        getElement("previousCourse");

    const next =
        getElement("nextCourse");

    const apply =
        getElement("detailApplyBtn");


    if (closeButton) {
        closeButton.addEventListener(
            "click",
            closeCourseModal
        );
    }


    if (overlay) {
        overlay.addEventListener(
            "click",
            closeCourseModal
        );
    }


    if (previous) {

        previous.addEventListener(
            "click",
            () => {

                currentCourseIndex =
                    currentCourseIndex === 0
                        ? courses.length - 1
                        : currentCourseIndex - 1;

                updateCourseModal();

            }
        );

    }


    if (next) {

        next.addEventListener(
            "click",
            () => {

                currentCourseIndex =
                    currentCourseIndex === courses.length - 1
                        ? 0
                        : currentCourseIndex + 1;

                updateCourseModal();

            }
        );

    }


    if (apply) {

        apply.addEventListener(
            "click",
            () => selectCourseForApplication(
                currentCourseIndex
            )
        );

    }


    document.addEventListener(
        "keydown",
        event => {

            if (event.key === "Escape") {
                closeCourseModal();
            }

        }
    );

}


/* =========================================================
   INPUT CLEANING
========================================================= */

function initPhoneInputs() {

    [
        getElement("phone"),
        getElement("guardianPhone")
    ].forEach(input => {

        if (!input) {
            return;
        }


        input.addEventListener(
            "input",
            () => {

                input.value =
                    input.value
                        .replace(/\D/g, "")
                        .slice(0, 10);

            }
        );

    });

}


/* =========================================================
   APPLICATION VALIDATION
========================================================= */

function validateApplication(data) {

    if (data.gender && !["male", "female", "other", "prefer_not_to_say"].includes(data.gender)) {
        return { valid: false, message: "Please choose a gender from the list, or leave it unselected." };
    }

    if (!data.photoUploaded) {

        return {
            valid: false,
            message: "Please upload the student's passport-size photograph in the square box at the top of the form."
        };

    }


    if (!data.fullName || data.fullName.length < 2) {

        return {
            valid: false,
            message: "Please enter the student's full name."
        };

    }


    if (!data.parentName || data.parentName.length < 2) {

        return {
            valid: false,
            message: "Please enter the parent / guardian name."
        };

    }


    if (data.aadhaarLast4 && !/^[0-9]{4}$/.test(data.aadhaarLast4)) {
        return { valid: false, message: "Enter only the last 4 Aadhaar digits, or leave blank." };
    }

    if (!isValidPhone(data.phone)) {

        return {
            valid: false,
            message: "Student phone number must contain exactly 10 digits."
        };

    }


    if (
        data.guardianPhone &&
        !isValidPhone(data.guardianPhone)
    ) {

        return {
            valid: false,
            message: "Guardian phone number must contain exactly 10 digits."
        };

    }


    if (!isValidEmail(data.email)) {

        return {
            valid: false,
            message: "Please enter a valid student email."
        };

    }


    if (!data.dob) {

        return {
            valid: false,
            message: "Please select the date of birth."
        };

    }


    if (!data.qualification) {

        return {
            valid: false,
            message: "Please select a qualification."
        };

    }


    if (!data.coursePreference) {

        return {
            valid: false,
            message: "Please select a course."
        };

    }


    if (!data.batch) {

        return {
            valid: false,
            message: "Please select a preferred batch."
        };

    }


    if (!data.address || data.address.length < 3) {

        return {
            valid: false,
            message: "Please enter the address."
        };

    }


    if (!data.agreement) {

        return {
            valid: false,
            message: "Please confirm that the information is correct."
        };

    }


    return {
        valid: true
    };

}


/* =========================================================
   EMAILJS
========================================================= */

async function sendAdminEmail(params) {

    if (!window.emailjs) {
        throw new Error("EmailJS is not available.");
    }


    return emailjs.send(
        EMAILJS_SERVICE_ID,
        EMAILJS_ADMIN_TEMPLATE,
        params
    );

}


async function sendApplicantEmail(params) {

    if (!window.emailjs) {
        throw new Error("EmailJS is not available.");
    }


    return emailjs.send(
        EMAILJS_SERVICE_ID,
        EMAILJS_APPLICANT_TEMPLATE,
        params
    );

}


/* =========================================================
   APPLICATION SUBMISSION
========================================================= */

async function submitApplication(event) {

    event.preventDefault();


    const form =
        getElement("applicationForm");

    const submitButton =
        getElement("applicationSubmit");


    if (!form || !submitButton) {
        return;
    }


    const fullName =
        getElement("fullName").value.trim();

    const gender = getElement("gender")?.value || "";

    const parentName =
        getElement("parentName").value.trim();

    const phone =
        getElement("phone").value.trim();

    const guardianPhone =
        getElement("guardianPhone").value.trim();

    const email =
        getElement("email").value.trim();

    const dob =
        getElement("dob").value;

    const aadhaarLast4 =
        getElement("aadhaarLast4")?.value.trim() || "";

    const qualification =
        getElement("qualification").value;

    const coursePreference =
        getElement("coursePreference").value;

    const batch =
        getElement("batch").value;

    const source =
        getElement("source").value;

    const address =
        getElement("address").value.trim();

    const message =
        getElement("message").value.trim();

    const agreement =
        getElement("agreement").checked;


    const data = {

        fullName,
        gender,
        parentName,
        phone,
        guardianPhone,
        email,
        dob,
        aadhaarLast4,
        qualification,
        coursePreference,
        batch,
        source,
        address,
        message,
        agreement,
        photoUploaded: Boolean(studentPhotoDataUrl)

    };


    const validation =
        validateApplication(data);


    if (!validation.valid) {

        showFormMessage(
            "error",
            validation.message
        );

        return;

    }


    if (pendingDraft && pendingDraft.appId) {

        showFormMessage(
            "info",
            "You already have an application waiting for the ₹100 payment — complete that payment now, or choose to pay at the centre, before submitting again."
        );

        openPaymentStep(pendingDraft.appId);

        return;
    }


    submitButton.disabled = true;

    submitButton.textContent =
        "Submitting Application...";


    showFormMessage(
        "info",
        "Please wait while your application is being submitted."
    );


    try {

        /*
         * Save application to Firestore.
         */

        const createdAt =
            new Date().toISOString();

        const paymentToken =
            crypto.randomUUID
                ? crypto.randomUUID()
                : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(
                    /[xy]/g,
                    c => {
                        const r =
                            crypto.getRandomValues(new Uint8Array(1))[0] % 16;
                        const v = c === "x" ? r : (r & 0x3 | 0x8);
                        return v.toString(16);
                    }
                );


        const storedPhoto = await storeStudentPhoto(studentPhotoDataUrl);

        const applicationData = {

            fullName,
            ...(gender ? { gender } : {}),
            parentName,
            phone,
            guardianPhone,
            email,
            dob,
            ...(aadhaarLast4 ? { aadhaarLast4 } : {}),
            qualification,
            address,
            coursePreference,
            batch,
            source,
            message,

            photo: storedPhoto,

            payment: {
                status: "awaiting",
                amount: ADMISSION_FEE
            },

            status: "Pending Payment",

            paymentToken,

            createdAt

        };


        const applicationDocRef =
            await addDoc(
                collection(db, "applications"),
                applicationData
            );


        /*
         * The application is a DRAFT now. Confirmation and
         * emails happen only after the backend verifies the
         * ₹100 Razorpay payment — see the payment step below.
         */

        pendingDraft = {
            appId: applicationDocRef ? applicationDocRef.id : "",
            token: paymentToken
        };


        try {

            localStorage.setItem(
                PENDING_STORAGE_KEY,
                JSON.stringify(pendingDraft)
            );

        } catch (storeError) {
            /* storage unavailable — in-memory draft still works */
        }


        showFormMessage(
            "info",
            "Your details are saved. Complete the ₹100 admission payment to submit your application — you will get a confirmation right after the payment is verified."
        );


        if (applicationDocRef) {
            openPaymentStep(applicationDocRef.id);
        }





        submitButton.disabled = false;

        submitButton.textContent =
            "Submit Application";


        window.scrollTo({
            top:
                document.getElementById(
                    "admission"
                )?.offsetTop || 0,
            behavior: "smooth"
        });


    } catch (error) {

        console.error(
            "Application submission error:",
            error
        );


        showFormMessage(
            "error",
            error.message ||
            "Could not submit the application. Please try again."
        );


        submitButton.disabled = false;

        submitButton.textContent =
            "Submit Application";

    }

}


/* =========================================================
   PASSPORT PHOTO UPLOAD (student form)
========================================================= */

let studentPhotoDataUrl = "";


function setStudentPhoto(dataUrl) {

    studentPhotoDataUrl = dataUrl || "";

    const box = getElement("photoBox");
    const preview = getElement("photoPreview");
    const prompt = getElement("photoPrompt");
    const remove = getElement("photoRemove");

    if (!preview || !prompt) {
        return;
    }

    if (studentPhotoDataUrl) {

        preview.src = studentPhotoDataUrl;
        preview.hidden = false;
        prompt.hidden = true;

        if (remove) {
            remove.hidden = false;
        }

        box?.classList.add("has-photo");

    } else {

        preview.removeAttribute("src");
        preview.hidden = true;
        prompt.hidden = false;

        if (remove) {
            remove.hidden = true;
        }

        box?.classList.remove("has-photo");

    }

}


function handlePhotoFile(file) {

    processPassportPhoto(file, (error, dataUrl) => {

        if (error) {

            showFormMessage("error", error);
            return;

        }

        setStudentPhoto(dataUrl);

    });

}


function assessPassportPhoto(img, type) {

    if (img.width < 240 || img.height < 240) {

        return "That image is too small to be a real passport photo (minimum 240 × 240 pixels). Please upload the original photograph.";

    }

    const S = 96;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    canvas.width = S;
    canvas.height = S;
    ctx.drawImage(img, 0, 0, img.width, img.height, 0, 0, S, S);

    let data;

    try {
        data = ctx.getImageData(0, 0, S, S).data;
    } catch (e) {
        return null;
    }

    const colors = new Set();
    let sum = 0;
    let sumSq = 0;
    let transparent = 0;
    const total = data.length / 4;

    for (let i = 0; i < data.length; i += 4) {

        if (data[i + 3] < 250) {
            transparent++;
        }

        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        sum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
        sumSq += (0.2126 * r + 0.7152 * g + 0.0722 * b) * (0.2126 * r + 0.7152 * g + 0.0722 * b);
        colors.add(((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5));

    }

    if (type === "image/png" && transparent / total > 0.06) {

        return "The image has transparent areas — a passport photograph must be a solid photo (JPG), not a cut-out or sticker.";

    }

    const mean = sum / total;
    const stdev = Math.sqrt(Math.max(0, sumSq / total - mean * mean));

    if (stdev < 10 || colors.size < 20) {

        return "That doesn't look like a real photograph — it is flat or graphic (like a logo or blank image). Please upload the student's actual passport-size photo.";

    }

    return null;

}


function processPassportPhoto(file, done) {

    if (!file) {
        return;
    }

    if (!/^image\/(jpeg|jpg|png)$/.test(file.type || "")) {

        done("The photo must be a JPG or PNG image — a real passport-size photograph.");
        return;

    }

    if (file.size < 10000) {

        done("That image file is too small (under 10 KB) to be a real photograph. Upload the original passport-size photo.");
        return;

    }

    const reader = new FileReader();

    reader.onload = () => {

        const img = new Image();

        img.onload = () => {

            const problem = assessPassportPhoto(img, file.type);

            if (problem) {
                done(problem);
                return;
            }

            const SIZE = 360;
            const canvas = document.createElement("canvas");
            canvas.width = SIZE;
            canvas.height = SIZE;

            const ctx = canvas.getContext("2d");
            ctx.fillStyle = "#f4efe2";
            ctx.fillRect(0, 0, SIZE, SIZE);

            const side = Math.min(img.width, img.height);

            ctx.drawImage(
                img,
                (img.width - side) / 2,
                (img.height - side) / 2,
                side,
                side,
                0, 0, SIZE, SIZE
            );

            let quality = 0.82;
            let dataUrl = canvas.toDataURL("image/jpeg", quality);

            while (dataUrl.length > 380000 && quality > 0.4) {
                quality -= 0.1;
                dataUrl = canvas.toDataURL("image/jpeg", quality);
            }

            if (dataUrl.length > 500000) {

                done("That photo is too large to upload — please retake it in good light and try again.");
                return;

            }

            done(null, dataUrl);

        };

        img.onerror = () => done("Could not read that image. Please try another photo.");

        img.src = reader.result;

    };

    reader.onerror = () => done("Could not read that file. Please try another photo.");

    reader.readAsDataURL(file);

}


function initPhotoUpload() {

    const box = getElement("photoBox");
    const input = getElement("studentPhoto");
    const remove = getElement("photoRemove");

    if (!box || !input) {
        return;
    }

    box.addEventListener("click", event => {

        if (event.target === remove) {
            return;
        }

        input.click();

    });

    box.addEventListener("keydown", event => {

        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            input.click();
        }

    });

    box.addEventListener("dragover", event => event.preventDefault());

    box.addEventListener("drop", event => {

        event.preventDefault();

        const file = event.dataTransfer?.files?.[0];

        if (file) {
            handlePhotoFile(file);
        }

    });

    input.addEventListener("change", () => {

        if (input.files && input.files[0]) {
            handlePhotoFile(input.files[0]);
        }

    });

    remove?.addEventListener("click", event => {

        event.stopPropagation();
        input.value = "";
        setStudentPhoto("");

    });

}


/* =========================================================
   ₹100 ADMISSION FEE — PAYMENT STEP
========================================================= */

let paymentApplicationId = null;
let pendingDraft = null;
let paymentState = "idle";
let checkoutSdkPromise = null;


function paymentHeaders() {
    return { "Content-Type": "application/json" };
}


function loadRazorpaySdk() {

    if (window.Razorpay) {
        return Promise.resolve();
    }

    if (!checkoutSdkPromise) {

        checkoutSdkPromise = new Promise((resolve, reject) => {

            const tag = document.createElement("script");

            tag.src = "https://checkout.razorpay.com/v1/checkout.js";
            tag.onload = () => resolve();
            tag.onerror = () => {
                checkoutSdkPromise = null;
                reject(new Error("Could not load the secure payment page."));
            };

            document.head.appendChild(tag);

        });
    }

    return checkoutSdkPromise;

}


function clearPendingDraft() {

    pendingDraft = null;
    paymentApplicationId = null;

    try {
        localStorage.removeItem(PENDING_STORAGE_KEY);
    } catch (storeError) { /* ignore */ }

}


function resetApplicationForm() {

    const form = getElement("applicationForm");

    if (form) {
        form.reset();
    }

    setStudentPhoto("");

}


function closePaymentSuccessDialog() {
    const dialog = getElement("paymentSuccessModal");
    if (!dialog || dialog.hidden) return;
    dialog.hidden = true;
    document.body.classList.remove("modal-open");
}

function showPaymentSuccessDialog() {
    const dialog = getElement("paymentSuccessModal");
    if (!dialog) {
        // A missing optional modal must not hide a confirmed payment from the applicant.
        showFormMessage("success", "₹100 payment verified successfully. Your admission application has been submitted.");
        return;
    }
    dialog.hidden = false;
    document.body.classList.add("modal-open");
    getElement("paymentSuccessDone")?.focus();
}

function initPaymentSuccessDialog() {
    const dialog = getElement("paymentSuccessModal");
    if (!dialog) return;
    getElement("paymentSuccessClose")?.addEventListener("click", closePaymentSuccessDialog);
    getElement("paymentSuccessDone")?.addEventListener("click", closePaymentSuccessDialog);
    dialog.addEventListener("click", event => {
        if (event.target === dialog) closePaymentSuccessDialog();
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && !dialog.hidden) closePaymentSuccessDialog();
    });
}


function markSubmittedLocally(message) {

    clearPendingDraft();

    closePaymentStep();

    showFormMessage("success", message);

    resetApplicationForm();

    showPaymentSuccessDialog();

    const box = getElement("applicationMessage");

    box?.scrollIntoView({ behavior: "smooth", block: "center" });

}


function finalizeAfterPayment(appId, token) {

    /* Poll /status so a lost verify response never loses a paid student. */

    return new Promise(resolve => {

        let tries = 0;

        const tick = async () => {

            tries++;

            try {

                const res = await fetch(PAYMENTS_API_BASE + "/status", {
                    method: "POST",
                    headers: paymentHeaders(),
                    body: JSON.stringify({ appId, paymentToken: token })
                });

                const data = await res.json();

                if (data && data.finalized) {
                    resolve(true);
                    return;
                }

            } catch (error) {
                /* network still down — keep trying */
            }

            if (tries >= 12) {
                resolve(false);
                return;
            }

            setTimeout(tick, 2500);

        };

        setTimeout(tick, 1500);

    });

}


async function payWithRazorpay(appId) {

    if (paymentState === "opening" || paymentState === "verifying") {
        return;
    }

    const token = pendingDraft && pendingDraft.token;

    if (!token) {
        showFormMessage(
            "error",
            "This payment needs to be resumed from the message below the form on the admission page — please scroll down and confirm, or complete the payment at the centre."
        );
        return;
    }

    paymentState = "opening";
    setPaymentNotice("Connecting to secure payment gateway… Please wait.");

    const payBtn = getElement("razorpayPayBtn");

    if (payBtn) {
        payBtn.disabled = true;
        payBtn.textContent = "Preparing payment…";
    }

    try {

        // A pending order request must not leave the payment button stuck forever.
        // An aborted request can still have reached the server: do NOT auto-retry.
        const orderController = new AbortController();
        const orderTimeout = setTimeout(() => orderController.abort(), 15000);
        let res;
        try {
            res = await fetch(PAYMENTS_API_BASE + "/create-order", {
                method: "POST",
                headers: paymentHeaders(),
                body: JSON.stringify({ appId, paymentToken: token }),
                signal: orderController.signal
            });
        } catch (orderNetworkError) {
            if (orderNetworkError.name === "AbortError") {
                throw new Error("Payment server did not respond within 15 seconds. Your application is still saved. Contact the institute to check payment status before trying again.");
            }
            throw new Error("Cannot contact payment server: " + (orderNetworkError.message || "network error") + ". Check connectivity and contact the institute before retrying.");
        } finally {
            clearTimeout(orderTimeout);
        }

        const order = await res.json().catch(() => {
            throw new Error("Payment server returned an invalid response (HTTP " + res.status + ").");
        });

        if (payBtn) {
            payBtn.disabled = false;
            payBtn.textContent = "Pay ₹100 securely";
        }

        if (order.alreadyPaid) {

            paymentState = "done";

            markSubmittedLocally(
                "Admission Application Submitted Successfully — your ₹100 payment was already verified." +
                " Visit the centre with 2 passport-size photographs and a photocopy of your Aadhaar card."
            );

            return;
        }

        if (!res.ok || !order.orderId) {
            if (res.status === 404 && /application not found/i.test(String(order.error || ""))) {
                // Backend explicitly confirmed this application no longer exists.
                // No checkout/payment has been started by this request.
                clearPendingDraft();
                paymentState = "idle";
                closePaymentStep();
                showFormMessage("error", "This saved application is no longer available. Please check that you were not charged, then submit a fresh application. Your previous paid applications are unaffected.");
                return;
            }
            throw new Error(order.error || "Could not start the payment.");
        }

        setPaymentNotice("Loading Razorpay checkout…");
        await Promise.race([
            loadRazorpaySdk(),
            new Promise((_, reject) => setTimeout(() => reject(new Error("Razorpay checkout script did not load within 12 seconds. Please check browser restrictions or network settings.")), 12000))
        ]);

        paymentState = "checkout";

        const checkout = new window.Razorpay({

            key: order.keyId,
            amount: order.amount,
            currency: order.currency,
            name: order.name || "Rehaan Computers",
            description: "Admission fee — block your seat",
            order_id: order.orderId,

            handler: async response => {

                paymentState = "verifying";

                setPaymentNotice(
                    "Payment made — verifying with the institute… do not close this page."
                );

                try {

                    const verifyRes = await fetch(PAYMENTS_API_BASE + "/verify", {
                        method: "POST",
                        headers: paymentHeaders(),
                        body: JSON.stringify({
                            appId,
                            paymentToken: token,
                            razorpayOrderId: response.razorpay_order_id,
                            razorpayPaymentId: response.razorpay_payment_id,
                            razorpaySignature: response.razorpay_signature
                        })
                    });

                    const verify = await verifyRes.json();

                    if (verifyRes.ok && verify.verified) {

                        paymentState = "done";

                        markSubmittedLocally(
                            "Admission Application Submitted Successfully — ₹100 payment verified." +
                            " Visit the centre with 2 passport-size photographs and a photocopy of your Aadhaar card."
                        );

                        return;
                    }

                    if (verifyRes.status === 202) {
                        /* accepted for reconciliation — confirm via /status */
                        const okSoon = await finalizeAfterPayment(appId, token);

                        paymentState = okSoon ? "done" : "pending";

                        if (okSoon) {

                            markSubmittedLocally(
                                "Admission Application Submitted Successfully — ₹100 payment verified."
                            );

                        } else {
                            closePaymentStep();
                            showFormMessage(
                                "info",
                                "Payment received and being confirmed automatically — your application is safe. You will receive the confirmation email shortly."
                            );
                        }

                        return;
                    }

                    paymentState = "pending";

                    closePaymentStep();

                    showFormMessage(
                        "error",
                        (verify.error || "Payment verification failed.") +
                        " Your application is saved — you can retry the payment or complete it at the centre."
                    );

                } catch (verifyError) {

                    /* response lost — reconcile without asking them to pay twice */

                    const okSoon = await finalizeAfterPayment(appId, token);

                    if (okSoon) {

                        paymentState = "done";

                        markSubmittedLocally(
                            "Admission Application Submitted Successfully — ₹100 payment verified."
                        );

                    } else {

                        paymentState = "pending";

                        closePaymentStep();

                        showFormMessage(
                            "info",
                            "Your payment is being verified automatically — keep this application reference safe and watch for the confirmation email."
                        );
                    }
                }
            },

            modal: {
                ondismiss: () => {

                    paymentState = "pending";

                    closePaymentStep();

                    showFormMessage(
                        "info",
                        "Payment not completed — your details are saved as a pending application. You can retry the ₹100 payment from this page any time, or choose to pay at the centre."
                    );
                }
            },

            theme: {
                color: "#c9a227"
            }

        });

        checkout.on("payment.failed", () => {

            paymentState = "pending";

            closePaymentStep();

            setPaymentNotice("Payment was not completed. Check your bank or UPI history before trying again to avoid a duplicate debit.");
            showFormMessage(
                "error",
                "Payment not confirmed. Check your bank or UPI history before retrying; a debit may be pending."
            );

        });

        setPaymentNotice("Opening secure payment screen… If it does not appear, check for a browser popup restriction.");
        checkout.open();

    } catch (error) {

        paymentState = "pending";

        if (payBtn) {
            payBtn.disabled = false;
            payBtn.textContent = "Pay ₹100 securely";
        }

        const reason = error?.message || "Payment could not be started.";
        setPaymentNotice("Payment screen did not open: " + reason + " Check the status before retrying.");
        showFormMessage(
            "error",
            reason + " Your application remains pending. Check for a bank debit before retrying."
        );
    }

}


function setPaymentNotice(text) {

    const el = getElement("razorpayStatus");

    if (el) {
        el.textContent = text;
    }

}


async function chooseOfflinePayment(note) {

    const appId = paymentApplicationId;

    closePaymentStep();

    if (!appId) {
        showFormMessage("info", note);
        return;
    }

    try {

        await updateDoc(
            doc(db, "applications", appId),
            { status: "Pending Offline Payment" }
        );

        clearPendingDraft();

        showFormMessage("success", note);

        resetApplicationForm();

    } catch (error) {

        clearPendingDraft();

        showFormMessage(
            "info",
            note + " (The institute was notified about your choice when you visit.)"
        );

        resetApplicationForm();
    }

}


function ensureRazorpayBlock() {

    if (getElement("razorpayPayBtn")) {
        return;
    }

    const modal = getElement("paymentModal");

    const anchor = getElement("paymentAppId");

    if (!modal || !anchor) {
        return;
    }

    const holder = anchor.closest("p, div") || anchor;

    const block = document.createElement("div");

    block.id = "razorpayBlock";
    block.style.margin = "0 0 18px";
    block.style.display = "flex";
    block.style.flexDirection = "column";
    block.style.gap = "10px";

    block.innerHTML = `
        <button type="button" id="razorpayPayBtn" class="primary-btn"
            style="width:100%;justify-content:center">Pay ₹100 securely</button>
        <p id="razorpayStatus" style="margin:0;font-size:0.85rem;min-height:1.2em"></p>
    `;

    holder.parentNode.insertBefore(block, holder.nextSibling);

    getElement("razorpayPayBtn").addEventListener(
        "click",
        () => payWithRazorpay(paymentApplicationId)
    );

}


function openPaymentStep(appId) {

    paymentApplicationId = appId;

    const modal = getElement("paymentModal");

    if (!modal) {
        return;
    }

    const idEl = getElement("paymentAppId");

    if (idEl) {
        idEl.textContent = "#" + String(appId).slice(0, 8).toUpperCase();
    }

    const upi = getElement("upiIdText");

    if (upi) {
        upi.textContent = UPI_ID;
    }

    const ref = getElement("paymentReference");

    if (ref) {
        ref.value = "";
    }

    ensureRazorpayBlock();

    setPaymentNotice(
        paymentState === "pending"
            ? "Payment is pending. Check your bank or UPI history before retrying."
            : "Tap Pay ₹100 Securely. The checkout may take a few seconds to appear."
    );

    // Preload the official checkout library while the student reviews this screen.
    // The actual order is still requested only when the Pay button is pressed.
    loadRazorpaySdk().catch(() => {
        setPaymentNotice("Payment gateway couldn't load. Check your internet connection and try again.");
    });

    modal.hidden = false;

    document.body.classList.add("modal-open");

    modal.scrollIntoView
        ? modal.scrollIntoView({ behavior: "smooth", block: "center" })
        : window.scrollTo({ top: 0, behavior: "smooth" });

}


function closePaymentStep() {

    const modal = getElement("paymentModal");

    if (modal) {
        modal.hidden = true;
    }

    document.body.classList.remove("modal-open");

}


function recordPayment() {

    /* legacy entry point — offline choice only now */

    chooseOfflinePayment(
        "Noted — please pay the ₹100 admission fee at the centre when you visit for document verification."
    );

}


async function initPaymentResume() {

    let saved = null;

    try {
        saved = JSON.parse(localStorage.getItem(PENDING_STORAGE_KEY) || "null");
    } catch (parseError) { /* corrupted entry */ }

    if (!saved || !saved.appId || !saved.token) {
        return;
    }

    pendingDraft = saved;

    let state = null;

    try {

        const res = await fetch(PAYMENTS_API_BASE + "/status", {
            method: "POST",
            headers: paymentHeaders(),
            body: JSON.stringify({
                appId: saved.appId,
                paymentToken: saved.token
            })
        });

        state = await res.json();
        if (res.status === 404 && /application not found/i.test(String(state?.error || ""))) {
            clearPendingDraft();
            paymentState = "idle";
            showFormMessage("error", "A saved application reference has expired or been removed. Confirm no payment was debited, then complete a new admission form.");
            return;
        }
        if (!res.ok) return; // Do not erase sessions on temporary backend errors.

    } catch (error) {
        return; /* offline — keep the draft for the next visit */
    }

    if (!state) return;

    if (state.status === "Submitted" || state.finalized) {

        markSubmittedLocally(
            "Admission Application Submitted Successfully — your ₹100 payment was verified." +
            " Visit the centre with 2 passport-size photographs and a photocopy of your Aadhaar card."
        );

        return;
    }

    if (state.status === "Pending Payment") {

        paymentState = "pending";

        showFormMessage(
            "info",
            "Your application is waiting for the ₹100 payment — open the payment options below to complete it now."
        );

        openPaymentStep(saved.appId);
    }

}


function initPaymentStep() {
    const modal = getElement("paymentModal");
    if (!modal) return;

    getElement("paymentClose")?.addEventListener("click", () => {
        closePaymentStep();
        showFormMessage("info",
            "Your application remains pending. No payment has been recorded.");
    });

    initPaymentResume();
}


/* =========================================================
   ADMIN: ADMISSION NUMBER, APPROVE & FEE VERIFICATION
========================================================= */

function paymentLabel(payment) {

    const p = payment || {};

    if (p.status === "paid") {
        return "PAID ₹100 ✓" + (p.reference ? " • Ref " + p.reference : "");
    }

    if (p.status === "claimed") {
        return "Claimed online — verify" + (p.reference ? " • Ref " + p.reference : "");
    }

    if (p.status === "at_centre") {
        return "Will pay ₹100 at centre";
    }

    return "Pending (₹100)";

}


async function approveApplication(applicationId, data, button) {

    if (!window.confirm(
        "Approve this application?\n\n" +
        "Student: " + (data.fullName || "Unnamed") + "\n\n" +
        "Only approve AFTER the student has visited the centre and completed formalities (2 photographs + Aadhaar photocopy)."
    )) {
        return;
    }

    const card = button.closest(".application-card");

    const admissionNumber =
        (
            card?.querySelector(".admission-no-input")?.value || ""
        ).trim() ||
        button.dataset.nextAdmission ||
        "";

    button.disabled = true;
    button.textContent = "Approving...";

    try {

        await updateDoc(
            doc(
                db,
                "applications",
                applicationId
            ),
            {
                status: "Approved",
                admissionNumber,
                approvedAt: new Date().toISOString()
            }
        );


        /* student approval mail (never blocks approval) */

        try {

            if (window.emailjs && data.email) {

                await emailjs.send(
                    EMAILJS_SERVICE_ID,
                    EMAILJS_APPROVAL_TEMPLATE,
                    {
                        to_email: data.email,
                        student_name: data.fullName || "Student",
                        admission_number: admissionNumber,
                        course: data.coursePreference || "the selected course",
                        batch: data.batch || "As allotted",
                        institute: "Rehaan Computers, Charangam, Beerwah",
                        note: "Congratulations — your admission has been approved. Please report as per your batch timing."
                    }
                );

            }

        } catch (emailError) {

            console.warn(
                "Approval email not sent. Create the EmailJS approval template and set EMAILJS_APPROVAL_TEMPLATE.",
                emailError
            );

        }


        await loadApplications();

    } catch (error) {

        window.alert(
            "Could not approve this application.\n\n" +
            (error.message || "Firestore denied the update.")
        );

        button.disabled = false;
        button.textContent = "Approve";

    }

}


async function markFeePaid(applicationId, data, button) {

    if (button) {
        button.disabled = true;
        button.textContent = "Saving...";
    }

    try {

        await updateDoc(
            doc(
                db,
                "applications",
                applicationId
            ),
            {
                payment: {
                    status: "paid",
                    amount: ADMISSION_FEE,
                    mode: data?.payment?.mode || "cash",
                    reference: data?.payment?.reference || "",
                    verified: true,
                    updatedAt: new Date().toISOString()
                }
            }
        );

        await loadApplications();

    } catch (error) {

        window.alert(
            "Could not mark the fee as paid.\n\n" +
            (error.message || "Firestore denied the update.")
        );

        if (button) {
            button.disabled = false;
            button.textContent = "Mark Fee Paid";
        }

    }

}


async function saveAdmissionNumber(applicationId, input) {

    try {

        await updateDoc(
            doc(
                db,
                "applications",
                applicationId
            ),
            {
                admissionNumber: input.value.trim()
            }
        );

        input.classList.add("saved");

        setTimeout(
            () => input.classList.remove("saved"),
            1500
        );

    } catch (error) {

        console.error("Admission number save failed:", error);

    }

}


/* =========================================================
   APPLICATION FORM INIT
========================================================= */

function initApplicationForm() {

    const form =
        getElement("applicationForm");


    if (!form) {
        return;
    }


    form.addEventListener(
        "submit",
        submitApplication
    );

}


/* =========================================================
   ADMIN VERIFICATION
========================================================= */

async function verifyAdmin(user) {

    if (!user) {

        return {
            authorized: false,
            reason: "No authenticated user."
        };

    }


    try {

        const adminReference =
            doc(
                db,
                "admins",
                user.uid
            );


        const adminSnapshot =
            await getDoc(adminReference);


        if (!adminSnapshot.exists()) {

            return {
                authorized: false,
                reason:
                    "No administrator record was found for this Firebase account."
            };

        }


        const adminData =
            adminSnapshot.data();


        if (
            adminData.isAdmin !== true
        ) {

            return {
                authorized: false,
                reason:
                    "This administrator record does not have isAdmin set to true."
            };

        }


        if (
            adminData.uid &&
            adminData.uid !== user.uid
        ) {

            return {
                authorized: false,
                reason:
                    "The administrator UID does not match the signed-in account."
            };

        }


        return {
            authorized: true,
            data: adminData
        };


    } catch (error) {

        console.error(
            "Admin verification error:",
            error
        );


        return {
            authorized: false,
            reason:
                "Firestore permission denied while checking administrator access."
        };

    }

}


/* =========================================================
   ADMIN MESSAGE
========================================================= */

function showAdminMessage(
    type,
    message
) {

    const box =
        getElement("adminLoginMessage");


    if (!box) {
        return;
    }


    box.className =
        `message ${type}`;


    box.textContent =
        message;


    box.style.display =
        "block";

}


/* =========================================================
   ADMIN UI
========================================================= */

function showAdminDashboard() {

    const loginCard =
        getElement("adminLoginCard");

    const dashboard =
        getElement("adminDashboard");


    if (loginCard) {
        loginCard.style.display = "none";
    }


    if (dashboard) {
        dashboard.style.display = "block";
    }

}


function showAdminLogin() {

    const loginCard =
        getElement("adminLoginCard");

    const dashboard =
        getElement("adminDashboard");


    if (dashboard) {
        dashboard.style.display = "none";
    }


    if (loginCard) {
        loginCard.style.display = "block";
    }

}


/* =========================================================
   LOAD APPLICATIONS
========================================================= */

/*
 * Admin dashboard v8 — compact rows, stats, tabs, search,
 * full-photo lightbox, details/edit modal and offline "Add Student".
 * All records live in the same Firestore "applications" collection.
 */

const adminState = {
    apps: [],
    tab: "new",
    query: "",
    course: "",
    feeFilter: "all"
};



/* Admin-only monthly tuition tracking. The ₹100 admission fee is separate.
 * Billing begins one month after admission, using the same day (clamped for shorter months).
 * All day comparisons use local India calendar dates, not UTC milliseconds.
 */
const MONTHLY_TUITION_FEE = 999;
function indiaCalendarDate(date = new Date()) {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(date);
    const part = key => Number(parts.find(item => item.type === key).value);
    return { year: part("year"), month: part("month"), day: part("day") };
}
function monthDayDate(year, month, day) {
    return new Date(Date.UTC(year, month - 1, Math.min(day, new Date(Date.UTC(year, month, 0)).getUTCDate())));
}
function tuitionPeriod(data, today = indiaCalendarDate()) {
    if (!adminIsEnrolled(data) || !data.admissionNumber || data.enrolmentStatus === "Cancelled") return null;
    const joined = data.admissionDate || data.approvedAt;
    if (!joined || !/^\d{4}-\d{2}-\d{2}/.test(joined)) return null;
    const [year, month, day] = joined.slice(0, 10).split("-").map(Number);
    if (!year || !month || !day || month > 12 || day > 31) return null;
    const now = new Date(Date.UTC(today.year, today.month - 1, today.day));
    // The first monthly tuition installment is due one month after admission.
    let due = monthDayDate(year, month + 1, day);
    while (due < now) {
        due = monthDayDate(due.getUTCFullYear(), due.getUTCMonth() + 2, day);
    }
    const key = due.toISOString().slice(0, 10);
    const diff = Math.round((due.getTime() - now.getTime()) / 86400000);
    const paid = Number((data.monthlyFees || {})[key] || 0);
    return { key, due, diff, paid, remaining: Math.max(0, MONTHLY_TUITION_FEE - paid),
        sent: Boolean((data.feeReminders || {})[key]) };
}
function overdueMonthlyTuition(data, today = indiaCalendarDate()) {
    if (!adminIsEnrolled(data) || !data.admissionNumber || data.enrolmentStatus === "Cancelled") return null;
    const joined = data.admissionDate || data.approvedAt;
    if (!joined || !/^\d{4}-\d{2}-\d{2}/.test(joined)) return null;
    const [year, month, day] = joined.slice(0, 10).split("-").map(Number);
    if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
    const now = new Date(Date.UTC(today.year, today.month - 1, today.day));
    let due = monthDayDate(year, month + 1, day);
    let oldest = null;
    for (let i = 0; i < 240 && due < now; i++) {
        const key = due.toISOString().slice(0, 10);
        const received = Number((data.monthlyFees || {})[key] || 0);
        const balance = Math.max(0, MONTHLY_TUITION_FEE - received);
        const daysLate = Math.round((now.getTime() - due.getTime()) / 86400000);
        if (balance > 0 && !oldest) oldest = { key, balance, daysLate, review: daysLate > 5 };
        due = monthDayDate(due.getUTCFullYear(), due.getUTCMonth() + 2, day);
    }
    return oldest;
}
function tuitionWhatsAppMessage(data, bill) {
    return [
        "*REHAAN COMPUTERS*",
        "Charangam, Beerwah",
        "",
        "*MONTHLY FEE REMINDER*",
        "",
        "Dear " + (data.fullName || "Student") + ",",
        "",
        "Greetings from Rehaan Computers.",
        "This is a gentle reminder regarding your pending monthly course fee.",
        "",
        "*Student Name:* " + (data.fullName || "Student"),
        "*Admission No.:* " + (data.admissionNumber || "—"),
        "*Outstanding Fee:* Rs. " + bill.remaining,
        "*Due Date:* " + bill.key.split("-").reverse().join("-"),
        "",
        "Kindly clear your outstanding fee on or before the due date.",
        "",
        "*PAYMENT NUMBER: 6006433125*",
        "You may pay directly to this number.",
        "",
        "If you have already paid, kindly disregard this reminder and share your payment confirmation for verification.",
        "",
        "Thank you for your cooperation.",
        "",
        "*Accounts Department*",
        "*Rehaan Computers*"
    ].join("\n");
}
function actionableFeeReminder(data) {
    const upcoming = tuitionPeriod(data);
    const overdue = overdueMonthlyTuition(data);
    if (overdue) {
        const sent = Boolean((data.feeReminders || {})[overdue.key]);
        if (!sent && overdue.balance > 0) return {
            key: overdue.key, remaining: overdue.balance, diff: -overdue.daysLate, sent: false
        };
    }
    return upcoming && upcoming.diff <= 5 && upcoming.diff >= 0 &&
        upcoming.remaining > 0 && !upcoming.sent ? upcoming : null;
}
async function openTuitionReminder(id, data, bill) {
    if (!bill || bill.diff > 5 || bill.remaining <= 0 || bill.sent) return;
    const digits = String(data.phone || "").replace(/\D/g, "");
    if (!/^[6-9]\d{9}$/.test(digits)) {
        window.alert("Student phone must contain 10 digits.");
        return;
    }
    const url = "https://wa.me/91" + digits + "?text=" +
        encodeURIComponent(tuitionWhatsAppMessage(data, bill));
    // User gesture opens WhatsApp; this does NOT prove a message was sent.
    const opened = window.open(url, "_blank");
    if (opened) opened.opener = null;
    if (!opened) {
        window.alert("Pop-up blocked. Please allow WhatsApp pop-ups for this site.");
        return;
    }
    if (window.confirm("WhatsApp opened. Only click OK after you have actually pressed Send in WhatsApp. Mark this month's single reminder as sent?")) {
        try {
            await updateDoc(doc(db, "applications", id), {
                ["feeReminders." + bill.key]: new Date().toISOString()
            });
            await loadApplications();
        } catch (error) {
            window.alert("Reminder status was not saved: " + (error.message || error));
        }
    }
}

async function recordMonthlyTuition(id, data) {
    const upcoming = tuitionPeriod(data);
    const overdue = overdueMonthlyTuition(data);
    const bill = overdue ? { key: overdue.key, paid: MONTHLY_TUITION_FEE - overdue.balance } : upcoming;
    if (!bill) { window.alert("Set a valid admission date before recording monthly fees."); return; }
    const existing = Math.max(0, Number(bill.paid) || 0);
    const remaining = Math.max(0, MONTHLY_TUITION_FEE - existing);
    const modal = adminCreateModal("rcTuitionModal", `
      <div class="admin-modal-card rc-payment-modal">
        <button type="button" class="admin-modal-close" aria-label="Close">×</button>
        <p class="rc-pay-eyebrow">REHAAN COMPUTERS · FEE MANAGEMENT</p>
        <h3>Record Monthly Payment</h3>
        <p class="rc-pay-subtitle">${escapeHTML(data.fullName || "Student")} · ADM ${escapeHTML(String(data.admissionNumber || ""))} · Due ${escapeHTML(bill.key)}</p>
        <div class="rc-pay-stats">
          <div><span>Monthly fee</span><strong>₹${MONTHLY_TUITION_FEE}</strong></div>
          <div><span>Already received</span><strong>₹${existing}</strong></div>
          <div><span>Outstanding</span><strong class="rc-pay-due">₹${remaining}</strong></div>
        </div>
        <form id="rcPaymentForm" class="rc-payment-form">
          <label>New payment amount (₹)
            <input id="rcPaymentAmount" type="number" min="0.01" max="${remaining}" step="0.01" value="${remaining}" required>
          </label>
          <p class="rc-pay-preview">After payment: <strong id="rcPaymentBalance">₹0 remaining</strong></p>
          <button class="admin-save-btn" type="submit" ${remaining === 0 ? "disabled" : ""}>Confirm & Record Payment</button>
          <p class="admin-modal-msg" id="rcPaymentMessage" hidden></p>
        </form>
        <p class="rc-pay-help">This amount will be ADDED to payments already received, not replace them. ₹100 admission fee is separate.</p>
      </div>`);
    const form = modal.querySelector("#rcPaymentForm");
    const amount = modal.querySelector("#rcPaymentAmount");
    const balance = modal.querySelector("#rcPaymentBalance");
    const status = modal.querySelector("#rcPaymentMessage");
    const submit = form.querySelector('button[type="submit"]');
    amount.addEventListener("input", () => {
        const added = Number(amount.value) || 0;
        balance.textContent = "₹" + Math.max(0, remaining - added).toFixed(2) + " remaining";
    });
    form.addEventListener("submit", async event => {
        event.preventDefault();
        const added = Number(amount.value);
        if (!Number.isFinite(added) || added <= 0 || added > remaining || !/^\d+(?:\.\d{1,2})?$/.test(amount.value)) {
            status.hidden = false; status.className = "admin-modal-msg err";
            status.textContent = "Enter a valid new payment between ₹0.01 and ₹" + remaining + ".";
            return;
        }
        if (!window.confirm("Record an additional ₹" + added + " for " + (data.fullName || "student") + "?")) return;
        submit.disabled = true;
        try {
            // Re-read just before writing to guard against stale admin screens.
            const latestSnap = await getDoc(doc(db, "applications", id));
            if (!latestSnap.exists()) throw new Error("Student record no longer exists.");
            const latest = latestSnap.data();
            if (!adminIsEnrolled(latest) || !latest.admissionNumber) throw new Error("Student is no longer enrolled.");
            const currentlyPaid = Math.max(0, Number((latest.monthlyFees || {})[bill.key] || 0));
            if (currentlyPaid !== existing) throw new Error("Payment record changed. Close this window, refresh and try again.");
            if (currentlyPaid + added > MONTHLY_TUITION_FEE) throw new Error("Payment exceeds remaining balance.");
            const total = Math.round((currentlyPaid + added) * 100) / 100;
            await updateDoc(doc(db, "applications", id), {
                ["monthlyFees." + bill.key]: total
            });
            status.hidden = false; status.className = "admin-modal-msg ok";
            status.textContent = "Payment saved. Total received ₹" + total + ", remaining ₹" + (MONTHLY_TUITION_FEE - total) + ".";
            await loadApplications();
            setTimeout(() => { modal.hidden = true; }, 1300);
        } catch (error) {
            status.hidden = false; status.className = "admin-modal-msg err";
            status.textContent = "Payment not saved: " + (error.message || error);
            submit.disabled = false;
        }
    });
}

const ADMIN_QUALIFICATIONS = [
    "5th", "6th", "7th", "8th", "9th", "10th",
    "11th", "12th", "Diploma", "ITI",
    "Undergraduate", "Graduate", "Post Graduate", "Other"
];


function adminIsEnrolled(data) {
    return (data.status || "") === "Approved";
}


function nextAdmissionNumber() {

    let maxAdmission = 0;

    adminState.apps.forEach(entry => {

        const match = String(
            entry.data.admissionNumber || ""
        ).match(/(\d+)/);

        if (match) {
            maxAdmission = Math.max(maxAdmission, parseInt(match[1], 10));
        }

    });

    return String(maxAdmission + 1).padStart(3, "0");

}


async function loadApplications() {

    const list = getElement("applicationsList");

    if (!list) {
        return;
    }

    adminEnsureToolbar();

    list.innerHTML = `
        <div class="admin-loading">
            Loading applications...
        </div>
    `;

    try {

        const applicationsQuery =
            query(
                collection(db, "applications"),
                orderBy("createdAt", "desc")
            );

        const snapshot = await getDocs(applicationsQuery);

        adminState.apps = [];

        snapshot.forEach(entry => {
            adminState.apps.push({
                id: entry.id,
                data: entry.data() || {}
            });
        });

        renderAdminList();

    } catch (error) {

        console.error("Loading applications error:", error);

        list.innerHTML = `
            <div class="admin-error">
                <h3>Could Not Load Applications</h3>
                <p>${escapeHTML(error.message || "Firestore could not return the applications.")}</p>
            </div>
        `;

    }

}


function adminEnsureToolbar() {

    if (document.getElementById("adminToolbar")) {
        return;
    }

    const title = document.querySelector(".applications-title");

    if (!title || !title.parentNode) {
        return;
    }

    const bar = document.createElement("div");

    bar.id = "adminToolbar";

    bar.innerHTML = `
        <div class="admin-stats" id="adminStats"></div>
        <div class="admin-toolbar">
            <div class="admin-tabs" role="tablist">
                <button type="button" class="admin-tab is-active" data-tab="new">New Applications</button>
                <button type="button" class="admin-tab" data-tab="enrolled">Enrolled Students</button>
                <button type="button" class="admin-tab" data-tab="fees">💳 Fee Management</button>
                <button type="button" class="admin-tab" data-tab="all">All Records</button>
            </div>
            <div class="admin-tools">
                <input id="adminSearch" class="admin-search" type="search" placeholder="Search name, phone, email or admission no…" autocomplete="off">
                <select id="adminCourseFilter" class="admin-select"><option value="">All courses</option></select>
                <button type="button" id="adminCsvBtn" class="admin-action-button">Export CSV</button>
                <button type="button" id="adminAddBtn" class="admin-add-student-btn">+ Add Student (Offline)</button>
            </div>
        </div>
    `;

    title.parentNode.insertBefore(bar, title.nextSibling);

    bar.querySelectorAll(".admin-tab").forEach(tab => {
        tab.addEventListener("click", () => {
            bar.querySelectorAll(".admin-tab").forEach(x => x.classList.remove("is-active"));
            tab.classList.add("is-active");
            adminState.tab = tab.dataset.tab;
            renderAdminList();
        });
    });

    bar.querySelector("#adminSearch").addEventListener("input", event => {
        adminState.query = event.target.value.trim().toLowerCase();
        renderAdminList();
    });

    bar.querySelector("#adminCourseFilter").addEventListener("change", event => {
        adminState.course = event.target.value;
        renderAdminList();
    });

    bar.querySelector("#adminCsvBtn").addEventListener("click", exportAdminCsv);
    bar.querySelector("#adminAddBtn").addEventListener("click", openAddStudentModal);

}


function adminFilteredApps() {

    let arr = adminState.apps.slice();

    if (adminState.tab === "new") {
        arr = arr.filter(a => !adminIsEnrolled(a.data));
    } else if (adminState.tab === "enrolled" || adminState.tab === "fees") {
        arr = arr.filter(a => adminIsEnrolled(a.data) && (adminState.tab !== "fees" || Boolean(a.data.admissionNumber)));
    }

    if (adminState.course) {
        arr = arr.filter(a => String(a.data.coursePreference || a.data.course || "") === adminState.course);
    }

    if (adminState.query) {
        arr = arr.filter(a => (
            [
                a.data.fullName,
                a.data.parentName,
                a.data.phone,
                a.data.email,
                a.data.admissionNumber
            ].some(v => String(v || "").toLowerCase().includes(adminState.query))
        ));
    }

    return arr;

}



/* Premium admin-only monthly fee dashboard. This is a view of existing
   Firestore applications, not a new publicly readable collection. */
function renderFeeManagement(list, entries) {
    const money = n => "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
    const report = entries.map(entry => {
        const current = tuitionPeriod(entry.data);
        const overdue = overdueMonthlyTuition(entry.data);
        // The old ledger is kept separate from the one-time ₹100 admission payment.
        const dueKey = overdue ? overdue.key : current?.key;
        const fees = entry.data.monthlyFees || {};
        const paid = dueKey ? Number(fees[dueKey] || 0) : 0;
        const outstanding = Math.max(0, MONTHLY_TUITION_FEE - paid);
        return { ...entry, current, overdue, dueKey, paid, outstanding,
            reminder: actionableFeeReminder(entry.data),
            eligibleReminder: Boolean(actionableFeeReminder(entry.data)) };
    });
    const active = report.filter(x => x.current);
    const received = active.reduce((sum, x) => sum + x.paid, 0);
    const balance = active.reduce((sum, x) => sum + x.outstanding, 0);
    const reminders = active.filter(x => x.eligibleReminder).length;
    const overdue = active.filter(x => x.overdue).length;
    const filtered = report.filter(x => adminState.feeFilter === "all" ||
        (adminState.feeFilter === "reminders" && x.eligibleReminder) ||
        (adminState.feeFilter === "overdue" && Boolean(x.overdue)) ||
        (adminState.feeFilter === "paid" && x.dueKey && x.outstanding === 0) ||
        (adminState.feeFilter === "partial" && x.paid > 0 && x.outstanding > 0) ||
        (adminState.feeFilter === "unpaid" && x.dueKey && x.paid === 0));
    list.innerHTML = `
      <section class="rc-fees">
        <div class="rc-fees-top">
          <div><p class="rc-eyebrow">REHAAN COMPUTERS · ADMIN ONLY</p>
          <h2>Fee Management</h2><p>₹999 monthly tuition · due on admission anniversary · 5-day grace period</p></div>
          <span class="rc-fees-tag">Manual WhatsApp reminders</span>
        </div>
        <div class="rc-fees-kpis">
          <div><small>Students with billing date</small><strong>${active.length}</strong></div>
          <div><small>Received for displayed dues</small><strong>${money(received)}</strong></div>
          <div><small>Outstanding for displayed dues</small><strong>${money(balance)}</strong></div>
          <div><small>Reminders ready / overdue</small><strong>${reminders} / ${overdue}</strong></div>
        </div>
        <div class="rc-fees-heading"><strong>Student Fee Register</strong><label>Filter <select id="rcFeeFilter" aria-label="Filter monthly fees"><option value="all">All</option><option value="paid">Paid</option><option value="partial">Partially paid</option><option value="unpaid">Unpaid</option><option value="reminders">Reminders due</option><option value="overdue">Overdue</option></select></label></div>
        <div class="rc-fees-rows">
          ${filtered.length ? filtered.map(x => `
            <div class="rc-fee-row">
              <div class="rc-fee-identity">
                <b>${escapeHTML(x.data.fullName || "Unnamed Student")}</b>
                <small>ADM ${escapeHTML(String(x.data.admissionNumber || ""))} · ${escapeHTML(x.data.coursePreference || "Course not set")}</small>
                ${x.eligibleReminder ? `<button type="button" class="rc-fee-phone" data-fee-wa="${escapeHTML(x.id)}" title="Open WhatsApp with saved phone">📱 ${escapeHTML(x.data.phone || "")} · WhatsApp</button>` : `<small>${escapeHTML(x.data.phone || "")}</small>`}
              </div>
              <div class="rc-fee-amount">
                <b>${x.dueKey ? money(x.outstanding) : "Date needed"}</b>
                <small>${x.dueKey ? "Due " + x.dueKey : "Set admission date"} · ${x.dueKey && x.outstanding === 0 ? "Paid" : x.overdue ? (x.overdue.review ? "Cancellation review" : "Overdue") : x.paid > 0 ? "Partial" : "Upcoming"}</small><small>History: ${escapeHTML(Object.entries(x.data.monthlyFees || {}).sort(([a],[b]) => b.localeCompare(a)).slice(0, 3).map(([d,amt]) => d + " ₹" + amt).join(" · ") || "No payments recorded")}</small>
              </div>
              <div class="rc-fee-actions">
                ${x.current ? `<button type="button" data-fee-pay="${escapeHTML(x.id)}">Record Payment</button>` : ""}
                ${x.eligibleReminder ? `<button type="button" class="rc-reminder" data-fee-wa="${escapeHTML(x.id)}" title="Open personalized WhatsApp message">🔔 Send reminder</button>` : ""}
              </div>
            </div>`).join("") : '<p class="rc-fees-empty">No enrolled students match the current search and filters.</p>'}
        </div>
        <p class="rc-fees-footnote">Monthly fee is ₹999. Recorded payments reduce the outstanding balance; for example, ₹500 paid leaves ₹499 due. The 🔔 WhatsApp button appears during the final 5 days before an unpaid due date or when overdue.</p>
      </section>`;
    const feeFilter = list.querySelector("#rcFeeFilter");
    feeFilter.value = adminState.feeFilter;
    feeFilter.addEventListener("change", event => { adminState.feeFilter = event.target.value; renderAdminList(); });
    list.querySelectorAll("[data-fee-pay]").forEach(button => button.addEventListener("click", () => {
        const entry = report.find(x => x.id === button.dataset.feePay);
        if (entry) recordMonthlyTuition(entry.id, entry.data);
    }));
    list.querySelectorAll("[data-fee-wa]").forEach(button => button.addEventListener("click", () => {
        const entry = report.find(x => x.id === button.dataset.feeWa);
        if (entry && entry.reminder) openTuitionReminder(entry.id, entry.data, entry.reminder);
    }));
}

function renderAdminList() {

    const list = getElement("applicationsList");

    if (!list) {
        return;
    }

    const total = adminState.apps.length;
    const enrolled = adminState.apps.filter(a => adminIsEnrolled(a.data)).length;
    const feePaidCount = adminState.apps.filter(a => a.data.payment && a.data.payment.status === "paid").length;

    const stats = document.getElementById("adminStats");

    if (stats) {

        stats.innerHTML = [
            [total, "Total Records"],
            [total - enrolled, "Awaiting Approval"],
            [enrolled, "Enrolled Students"],
            ["₹" + (feePaidCount * ADMISSION_FEE), "Admission Fees Collected"]
        ].map(pair => `<div class="admin-stat"><strong>${pair[0]}</strong><span>${pair[1]}</span></div>`).join("");

    }

    const filterSel = document.getElementById("adminCourseFilter");

    if (filterSel) {

        const names = [...new Set(
            adminState.apps
                .map(a => a.data.coursePreference || a.data.course)
                .filter(Boolean)
        )];

        filterSel.innerHTML = '<option value="">All courses</option>' +
            names.map(n => `<option ${n === adminState.course ? "selected" : ""}>${escapeHTML(n)}</option>`).join("");

    }

    if (adminState.tab === "fees") {
        renderFeeManagement(list, adminFilteredApps());
        return;
    }
    const rows = adminFilteredApps();

    if (!rows.length) {

        const filtered = Boolean(adminState.query || adminState.course || adminState.tab !== "all");

        list.innerHTML = `
            <div class="no-applications">
                <h3>${filtered ? "Nothing matches this view" : "No Applications Yet"}</h3>
                <p>${adminState.apps.length
                    ? "Try another tab, search or course filter."
                    : "New admission applications will appear here. Use “Add Student” to enrol walk-ins from the institute."}</p>
            </div>
        `;

        return;

    }

    list.innerHTML = "";

    const nextAdm = nextAdmissionNumber();

    rows.forEach((entry, index) => {

        const id = entry.id;
        const data = entry.data;

        const approved = adminIsEnrolled(data);
        const paid = Boolean(data.payment && data.payment.status === "paid");
        const tuition = tuitionPeriod(data);
        const overdueTuition = overdueMonthlyTuition(data);
        const actionableReminder = actionableFeeReminder(data);

        const card = document.createElement("article");

        card.className =
            "application-card application-row" + (approved ? " is-enrolled" : "");

        card.dataset.applicationId = id;

        const photoCell = /^data:image\//.test(data.photo || "")
            ? `<button type="button" class="row-photo zoomable" data-photo-zoom aria-label="View full photo of ${escapeHTML(data.fullName || "applicant")}"><img src="${data.photo}" alt="Applicant photo"></button>`
            : studentAvatarPlaceholder(data);

        card.innerHTML = `
            ${photoCell}
            <div class="row-body">
                <div class="row-line1">
                    <span class="application-number">${String(index + 1).padStart(2, "0")} · ${approved ? "ENROLLED" : "APPLICATION"}</span>
                    <h3>${escapeHTML(data.fullName || "Unnamed Applicant")}</h3>
                    <span class="application-status ${approved ? "status-approved" : ""}">${escapeHTML(data.status || "New")}</span>
                    ${data.admissionNumber
                        ? `<span class="adm-chip">ADM ${escapeHTML(String(data.admissionNumber))}</span>`
                        : '<span class="adm-chip adm-chip-none">No admission no.</span>'}
                    ${data.channel === "offline" ? '<span class="src-chip">OFFLINE</span>' : ""}
                </div>
                <div class="row-meta">
                    <span>${escapeHTML(data.coursePreference || data.course || "—")}</span>
                    <span>· ${escapeHTML(data.batch || "—")}</span>
                    ${actionableReminder ? `<button type="button" class="rc-phone-reminder" data-act="phone-reminder" title="Open WhatsApp reminder for unpaid fee">📱 ${escapeHTML(data.phone || "—")}</button>` : `<span class="row-phone">${escapeHTML(data.phone || "—")}</span>`}
                    <span class="fee-chip ${paid ? "fee-ok" : "fee-pending"}">₹${ADMISSION_FEE}: ${escapeHTML(paymentLabel(data.payment))}</span>
                    ${tuition ? `<span class="fee-chip ${tuition.remaining === 0 ? "fee-ok" : "fee-pending"}">Monthly ₹${MONTHLY_TUITION_FEE}: ${tuition.remaining === 0 ? "Paid" : "₹" + tuition.remaining + " due " + tuition.key}</span>` : ""}
                    ${overdueTuition ? `<span class="fee-chip fee-pending">${overdueTuition.review ? "⚠ Cancellation review: " : "Overdue: "}₹${overdueTuition.balance} from ${overdueTuition.key} (${overdueTuition.daysLate} days). Admin decision required.</span>` : ""}
                </div>
            </div>
            <div class="row-actions">
                <div class="admission-entry"><span>Adm No</span><input class="admission-no-input" type="text" maxlength="10" placeholder="${nextAdm}" value="${escapeHTML(data.admissionNumber || "")}" data-application-id="${escapeHTML(id)}"></div>
                <button type="button" class="mark-paid-btn" data-act="fee" ${paid ? "disabled" : ""}>${paid ? "✓ Fee Paid" : "Mark Fee Paid"}</button>
                <button type="button" class="approve-application-btn" data-act="approve" data-next-admission="${nextAdm}" ${approved ? "disabled" : ""}>${approved ? "✓ Approved" : "Approve"}</button>
                ${tuition ? `<button type="button" class="admin-ghost-btn rc-monthly-action" data-act="monthly-fee" title="Record or update this student’s monthly fee payment">💳 Manage Fee</button>` : ""}
                ${actionableReminder
                  ? `<button type="button" class="admin-ghost-btn rc-reminder-action" data-act="monthly-reminder" title="Open WhatsApp reminder for this student's unpaid monthly fee" aria-label="WhatsApp fee reminder for ${escapeHTML(data.fullName || "student")}">🔔 WhatsApp</button>` : ""}
                <button type="button" class="admin-ghost-btn" data-act="details">Details</button>
                <button type="button" class="delete-application-btn" data-application-id="${escapeHTML(id)}">Delete</button>
            </div>
        `;

        card.querySelector("[data-photo-zoom]")?.addEventListener(
            "click",
            () => openAdminPhotoViewer(data.fullName, data.photo, data.admissionNumber)
        );

        card.querySelector('[data-act="approve"]')?.addEventListener(
            "click",
            event => {
                if (!approved) {
                    approveApplication(id, data, event.currentTarget);
                }
            }
        );

        card.querySelector('[data-act="fee"]')?.addEventListener(
            "click",
            event => {
                if (!paid) {
                    markFeePaid(id, data, event.currentTarget);
                }
            }
        );

        card.querySelector('[data-act="phone-reminder"]')?.addEventListener("click", () => openTuitionReminder(id, data, actionableReminder));
        card.querySelector('[data-act="monthly-fee"]')?.addEventListener(
            "click", () => recordMonthlyTuition(id, data)
        );
        card.querySelector('[data-act="monthly-reminder"]')?.addEventListener(
            "click", () => openTuitionReminder(id, data, tuition)
        );
        card.querySelector('[data-act="details"]')?.addEventListener(
            "click",
            () => openAdminDetails(id)
        );

        card.querySelector(".admission-no-input")?.addEventListener(
            "change",
            event => saveAdmissionNumber(id, event.currentTarget)
        );

        card.querySelector(".delete-application-btn")?.addEventListener(
            "click",
            event => deleteApplication(id, event.currentTarget)
        );

        list.appendChild(card);

    });

}


/* =========================================================
   ADMIN: FULL PHOTO VIEWER (click any student photo)
========================================================= */

function openAdminPhotoViewer(name, photoUrl, admissionNumber) {

    if (!/^data:image\//.test(photoUrl || "")) {
        return;
    }

    let box = document.getElementById("adminPhotoViewer");

    if (!box) {

        box = document.createElement("div");
        box.id = "adminPhotoViewer";
        box.className = "admin-lightbox";
        box.hidden = true;
        box.innerHTML = `
            <div class="admin-lightbox-inner">
                <button type="button" class="admin-lightbox-close" aria-label="Close">×</button>
                <img alt="Applicant full photo">
                <p></p>
            </div>
        `;
        document.body.appendChild(box);

        box.addEventListener("click", event => {
            if (event.target === box || event.target.classList.contains("admin-lightbox-close")) {
                box.hidden = true;
            }
        });

        document.addEventListener("keydown", event => {
            if (event.key === "Escape") {
                box.hidden = true;
            }
        });

    }

    box.querySelector("img").src = photoUrl;
    box.querySelector("p").textContent =
        (name || "Applicant") +
        (admissionNumber ? "  ·  Admission No " + admissionNumber : "");
    box.hidden = false;

}


/* =========================================================
   ADMIN: DETAILS + EDIT MODAL
========================================================= */

function openAdminDetails(applicationId) {

    const entry = adminState.apps.find(a => a.id === applicationId);

    if (!entry) {
        return;
    }

    const data = entry.data;

    const modal = adminCreateModal("adminDetailsModal", `
        <div class="admin-modal-card">
            <button type="button" class="admin-modal-close" aria-label="Close">×</button>
            <span class="admin-modal-kicker">STUDENT DETAILS</span>
            <button type="button" class="admin-ghost-btn admin-toggle-edit" aria-label="Edit student details" title="Edit student details" style="position:absolute;top:20px;right:65px;font-size:20px" >✎</button>
            <div class="admin-details-top">
                ${/^data:image\//.test(data.photo || "")
                    ? `<button type="button" class="row-photo zoomable admin-details-photo" data-photo-zoom aria-label="View full photo"><img src="${data.photo}" alt="Applicant photo"></button>`
                    : studentAvatarPlaceholder(data, "admin-details-photo")}
                <div>
                    <h3>${escapeHTML(data.fullName || "Unnamed Applicant")}</h3>
                    <p>${data.admissionNumber ? "Admission No " + escapeHTML(String(data.admissionNumber)) : "No admission number yet"} · ${data.channel === "offline" ? "Added offline by admin" : "Online application"} · Applied ${escapeHTML(formatDate(data.createdAt))}</p>
                </div>
            </div>
            <div class="admin-details-grid">
                ${adminField("Parent / Guardian", data.parentName)}
                ${adminField("Student Phone", data.phone)}
                ${adminField("Guardian Phone", data.guardianPhone)}
                ${adminField("Email", data.email)}
                ${adminField("Date of Birth", data.dob)}
                ${adminField("Aadhaar Last 4", data.aadhaarLast4 ? "XXXX XXXX " + data.aadhaarLast4 : "—")}
                ${adminField("Qualification", data.qualification)}
                ${adminField("Course", data.coursePreference || data.course)}
                ${adminField("Attendance Setup", data.attendanceSetup === "setup" ? "Requested" : "Skipped")}
                ${adminField("Source", data.source)}
                ${adminField("Approved On", data.approvedAt ? formatDate(data.approvedAt) : "—")}
                ${adminField("Address", data.address, true)}
                ${adminField("Message", data.message, true)}
                ${adminField("Admission Fee", paymentLabel(data.payment), true)}
            </div>
            <div class="admin-edit-fields" hidden>
            <div class="admin-edit-row">
<label>Full Name<input class="edit-fullName" value="${escapeHTML(data.fullName || "")}"></label>
<label>Parent / Guardian<input class="edit-parentName" value="${escapeHTML(data.parentName || "")}"></label>
<label>Student Phone<input class="edit-phone" maxlength="10" value="${escapeHTML(data.phone || "")}"></label>
<label>Guardian Phone<input class="edit-guardianPhone" value="${escapeHTML(data.guardianPhone || "")}"></label>
<label>Email<input type="email" class="edit-email" value="${escapeHTML(data.email || "")}"></label>
<label>Date of Birth<input type="date" class="edit-dob" value="${escapeHTML(data.dob || "")}"></label>
<label>Gender<select class="edit-gender"><option value="">Not specified</option><option value="male" ${data.gender === "male" ? "selected" : ""}>Male</option><option value="female" ${data.gender === "female" ? "selected" : ""}>Female</option></select></label>
<label>Roll No<input class="edit-rollNumber" value="${escapeHTML(data.rollNumber || data.admissionNumber || "")}"></label>
<label>Admission Date<input type="date" class="edit-admissionDate" value="${escapeHTML((data.admissionDate || "").slice(0,10))}"></label>
<label>Course<input class="edit-coursePreference" value="${escapeHTML(data.coursePreference || "")}"></label>
<label>Qualification<input class="edit-qualification" value="${escapeHTML(data.qualification || "")}"></label>
<label class="admin-edit-wide">Address<input class="edit-address" value="${escapeHTML(data.address || "")}"></label>
<label class="admin-edit-wide">Replace Photo (optional)<input class="edit-photo" type="file" accept="image/jpeg,image/png"></label>
<p class="admin-modal-hint edit-photo-notice">The existing photograph is kept unless you choose a replacement.</p>
</div>
<div class="admin-edit-row">
                <label>Admission No<input class="admin-edit-adm" type="text" maxlength="10" value="${escapeHTML(data.admissionNumber || "")}" placeholder="${nextAdmissionNumber()}"></label>
                <label>Batch<select class="admin-edit-batch">${["Morning", "Afternoon", "Evening"].concat(data.batch && !["Morning", "Afternoon", "Evening"].includes(data.batch) ? [data.batch] : []).map(b => `<option ${data.batch === b ? "selected" : ""}>${escapeHTML(b)}</option>`).join("")}</select></label>
                <label>Fee Status<select class="admin-edit-fee">${[
                    ["pending", "Pending (fee not received)"],
                    ["at_centre", "Will pay at centre"],
                    ["claimed", "Claimed online — verify"],
                    ["paid", "Paid — verified"]
                ].map(opt => `<option value="${opt[0]}" ${((data.payment && data.payment.status) || "pending") === opt[0] ? "selected" : ""}>${opt[1]}</option>`).join("")}</select></label>
                <label class="admin-edit-wide">Admin Note (private)<input class="admin-edit-note" type="text" value="${escapeHTML(data.adminNote || "")}"></label>
                <label class="admin-edit-wide">Record Status<select class="admin-edit-status"><option ${data.status === "New" ? "selected" : ""}>New</option><option ${data.status === "Approved" ? "selected" : ""}>Approved</option><option ${data.status === "Cancelled" ? "selected" : ""}>Cancelled</option></select></label>
            </div>
            <button type="button" class="admin-save-btn admin-save-edits">Save Changes</button>
            </div>
            ${data.channel === "offline" && data.status === "Approved" ? '<button type="button" class="admin-ghost-btn admin-send-admission" style="margin-top:14px">Send Admission Confirmation on WhatsApp ↗</button>' : ""}
            <p class="admin-modal-msg" hidden></p>
        </div>
    `);

    modal.querySelector("[data-photo-zoom]")?.addEventListener(
        "click",
        () => openAdminPhotoViewer(data.fullName, data.photo, data.admissionNumber)
    );

    const editGroup = modal.querySelector(".admin-edit-fields");
    modal.querySelector(".admin-toggle-edit").addEventListener("click", () => {
        editGroup.hidden = !editGroup.hidden;
        modal.querySelector(".admin-toggle-edit").textContent = editGroup.hidden ? "✎" : "✕";
    });
    modal.querySelector(".admin-send-admission")?.addEventListener("click", () => openAdmissionWhatsApp({
        ...data,
        coursePreference: data.coursePreference || data.course || "",
        admissionDate: (data.admissionDate || data.approvedAt || "").slice(0, 10)
    }));
    let updatedPhoto = null;
    modal.querySelector(".edit-photo").addEventListener("change", event => {
        const file = event.target.files && event.target.files[0];
        if (!file) return;
        openStudentCropper(file, url => {
            updatedPhoto = url;
            modal.querySelector(".edit-photo-notice").textContent = "Cropped replacement ready to save.";
        });
    });
    modal.querySelector(".admin-save-edits").addEventListener("click", async () => {

        const btn = modal.querySelector(".admin-save-edits");
        const msg = modal.querySelector(".admin-modal-msg");

        const feeVal = modal.querySelector(".admin-edit-fee").value;

        const getValue = name => modal.querySelector(".edit-" + name).value.trim();
        const newName = getValue("fullName");
        const newPhone = getValue("phone");
        if (newName !== (data.fullName || "") && newName.length < 2) {
            msg.hidden = false; msg.className = "admin-modal-msg err";
            msg.textContent = "Name must contain at least two characters."; return;
        }
        if (newPhone !== (data.phone || "") && newPhone && !/^[0-9]{10}$/.test(newPhone)) {
            msg.hidden = false; msg.className = "admin-modal-msg err";
            msg.textContent = "Edited phone number must contain exactly 10 digits."; return;
        }
        const patch = {
            fullName: getValue("fullName"),
            parentName: getValue("parentName"),
            phone: getValue("phone"),
            guardianPhone: getValue("guardianPhone"),
            email: getValue("email"),
            dob: getValue("dob"),
            gender: getValue("gender"),
            rollNumber: getValue("rollNumber"),
            admissionDate: getValue("admissionDate") || data.admissionDate || "",
            coursePreference: getValue("coursePreference"),
            qualification: getValue("qualification"),
            address: getValue("address"),
            ...(updatedPhoto ? {photo: updatedPhoto} : {}),
            admissionNumber: modal.querySelector(".admin-edit-adm").value.trim(),
            batch: modal.querySelector(".admin-edit-batch").value,
            adminNote: modal.querySelector(".admin-edit-note").value.trim(),
            status: modal.querySelector(".admin-edit-status").value,
        };
        // Only write fields that actually changed, preserving payment metadata and unrelated records.
        for (const key of Object.keys(patch)) {
            if (key !== "photo" && patch[key] === (data[key] ?? "")) delete patch[key];
        }
        if (feeVal !== ((data.payment && data.payment.status) || "pending")) {
            patch.payment = {...(data.payment || {}), status: feeVal, amount: ADMISSION_FEE,
                verified: feeVal === "paid", updatedAt: new Date().toISOString()};
        }
        if (!Object.keys(patch).length) {
            msg.hidden = false; msg.className = "admin-modal-msg ok"; msg.textContent = "No changes to save."; return;
        }

        if (patch.status === "Cancelled" && data.status !== "Cancelled") {
            const overdue = overdueMonthlyTuition(data);
            if (!overdue || !overdue.review) {
                window.alert("Cancellation review is available only after a monthly fee is overdue by more than five days.");
                return;
            }
            if (!window.confirm("Cancel admission for " + (data.fullName || "this student") + "? Confirm the fee ledger, payment receipts and any agreed extension first. The record will be retained.")) return;
            patch.cancelledAt = new Date().toISOString();
        }
        if (patch.status === "Approved" && data.status !== "Approved") {
            patch.approvedAt = new Date().toISOString();
        }

        btn.disabled = true;
        btn.textContent = "Saving…";

        try {

            await updateDoc(doc(db, "applications", applicationId), patch);

            msg.hidden = false;
            msg.textContent = "Saved ✓";
            msg.className = "admin-modal-msg ok";

            await loadApplications();
            setTimeout(() => { modal.hidden = true; }, 800);

        } catch (error) {

            msg.hidden = false;
            msg.textContent = "Could not save: " + (error.message || error);
            msg.className = "admin-modal-msg err";

        } finally {
            btn.disabled = false;
            btn.textContent = "Save Changes";
        }

    });

}


function adminCreateModal(id, inner) {

    let modal = document.getElementById(id);

    if (!modal) {

        modal = document.createElement("div");
        modal.id = id;
        modal.className = "admin-modal";
        document.body.appendChild(modal);

        modal.addEventListener("click", event => {
            if (event.target === modal) {
                modal.hidden = true;
            }
        });

        document.addEventListener("keydown", event => {
            if (event.key === "Escape") {
                modal.hidden = true;
            }
        });

    }

    modal.innerHTML = inner;
    modal.hidden = false;

    modal.querySelector(".admin-modal-close")?.addEventListener(
        "click",
        () => { modal.hidden = true; }
    );

    return modal;

}


/* =========================================================
   ADMIN: ADD STUDENT (offline walk-in enrolment)
   Fee is recorded as PAID ₹100 (received at centre).
========================================================= */

function studentAvatarPlaceholder(data, extraClass = "") {
    const gender = data.channel === "offline" ? String(data.gender || "").toLowerCase() : "";
    const shape = gender === "female"
        ? '<path d="M9 39V25c0-12 6-19 15-19s15 7 15 19v14l-7-5v-9c0-5-3-9-8-9s-8 4-8 9v9z" fill="currentColor" opacity=".82"/><ellipse cx="24" cy="25" rx="9" ry="11" fill="currentColor"/><path d="M7 45c1-10 8-15 17-15s16 5 17 15z" fill="currentColor"/>'
        : gender === "male"
        ? '<path d="M13 20c0-9 5-14 11-14 9 0 13 6 12 14l-3-4-5-4-6 2-7 6z" fill="currentColor"/><ellipse cx="24" cy="25" rx="10" ry="11" fill="currentColor"/><path d="M6 45c1-10 8-15 18-15s17 5 18 15z" fill="currentColor"/>'
        : '<circle cx="24" cy="20" r="11" fill="currentColor"/><path d="M5 45c1-11 8-17 19-17s18 6 19 17z" fill="currentColor"/>';
    const label = gender === "female" ? "Female silhouette (no uploaded photo)" : gender === "male" ? "Male silhouette (no uploaded photo)" : "No uploaded photo";
    return '<div class="row-photo row-photo-empty student-silhouette ' + extraClass + '" title="' + label + '" role="img" aria-label="' + label + '"><svg viewBox="0 0 48 48" width="36" height="36" aria-hidden="true" focusable="false">' + shape + '</svg></div>';
}

function openStudentCropper(file, onDone) {
    if (!file || !/^image\/(jpeg|jpg|png)$/.test(file.type || "")) { window.alert("Choose a JPG or PNG photograph."); return; }
    const image = new Image(), url = URL.createObjectURL(file);
    image.onerror = () => { URL.revokeObjectURL(url); window.alert("Could not open image."); };
    image.onload = () => {
        URL.revokeObjectURL(url);
        const modal = adminCreateModal("adminCropModal", `
          <div class="admin-modal-card" style="max-width:480px">
            <button type="button" class="admin-modal-close" aria-label="Cancel">×</button>
            <h3>Crop student photograph</h3><p>Preview a square profile photograph. Adjust zoom and position, then apply.</p>
            <canvas id="photoCropCanvas" width="360" height="360" style="display:block;width:min(100%,360px);margin:12px auto;border-radius:10px"></canvas>
            <label>Zoom<input id="cropZoom" type="range" min="1" max="3" step=".02" value="1" style="width:100%"></label>
            <label>Left / right<input id="cropX" type="range" min="0" max="100" value="50" style="width:100%"></label>
            <label>Up / down<input id="cropY" type="range" min="0" max="100" value="50" style="width:100%"></label>
            <button type="button" class="admin-save-btn" id="applyStudentCrop">Use this crop</button>
          </div>`);
        const canvas = modal.querySelector("#photoCropCanvas"), context = canvas.getContext("2d");
        const zoom = modal.querySelector("#cropZoom"), x = modal.querySelector("#cropX"), y = modal.querySelector("#cropY");
        const paint = () => {
            const side = Math.min(image.width,image.height)/Number(zoom.value);
            context.drawImage(image,(image.width-side)*Number(x.value)/100,(image.height-side)*Number(y.value)/100,side,side,0,0,360,360);
        };
        [zoom,x,y].forEach(el => el.addEventListener("input",paint));
        paint();
        modal.querySelector("#applyStudentCrop").addEventListener("click", () => {
            let q=.82, result=canvas.toDataURL("image/jpeg",q);
            while(result.length>380000 && q>.4){q-=.1; result=canvas.toDataURL("image/jpeg",q);}
            if(result.length>500000){window.alert("Cropped photo is too large.");return;}
            modal.hidden=true;onDone(result);
        });
    };
    image.src=url;
}

function admissionWhatsAppMessage(student) {
    return [
        "*REHAAN COMPUTERS*",
        "Charangam, Beerwah, Jammu & Kashmir",
        "E-Max India Affiliated Training Centre",
        "",
        "*OFFICIAL ADMISSION CONFIRMATION*",
        "",
        "Dear " + student.fullName + ",",
        "",
        "Congratulations! Your admission has been successfully registered at *Rehaan Computers*.",
        "",
        "*STUDENT ADMISSION DETAILS*",
        "*Full Name:* " + student.fullName,
        "*Admission Number:* " + student.admissionNumber,
        "*Institute Roll Number:* " + (student.rollNumber || student.admissionNumber),
        "*Course Enrolled:* " + student.coursePreference,
        "*Date of Admission:* " + student.admissionDate,
        "*Admission Status:* Confirmed",
        "",
        "Rehaan Computers is an E-Max India affiliated training centre committed to practical and quality computer education.",
        "",
        "Please keep your *Admission Number* and *Roll Number* safe for future reference.",
        "",
        "We welcome you and wish you success in your learning journey.",
        "",
        "*Admissions Department*",
        "*Rehaan Computers*"
    ].join("\n");
}
function openAdmissionWhatsApp(student) {
    const phone = String(student.phone || "").replace(/\D/g, "");
    if (!/^[6-9]\d{9}$/.test(phone)) { window.alert("A valid 10-digit student phone is required."); return; }
    const url = "https://wa.me/91" + phone + "?text=" + encodeURIComponent(admissionWhatsAppMessage(student));
    const tab = window.open(url, "_blank");
    if (tab) tab.opener = null;
    else window.alert("Please allow pop-ups to open the WhatsApp admission confirmation.");
}

function openAddStudentModal() {

    let photoData = "";

    const courseOptions =
        `<option value="">Select Course</option>` +
        courses.map(c =>
            `<option value="${escapeHTML(c.title)}">${escapeHTML(c.title)}</option>`
        ).join("");

    const modal = adminCreateModal("adminAddModal", `
        <div class="admin-modal-card">
            <button type="button" class="admin-modal-close" aria-label="Close">×</button>
            <span class="admin-modal-kicker">OFFLINE ENROLMENT</span>
            <h3>Add Student (Walk-in Enrolment)</h3>
            <p>For students who enrolled directly at the institute. Saved to the same register as online applications, marked <b>Approved</b> with the <b>₹${ADMISSION_FEE} admission fee PAID</b> (received at centre).</p>
            <div class="admin-photo-row">
                <div class="add-student-photo" id="addPhotoBox" tabindex="0" role="button" aria-label="Optional: attach scanned passport photo">
                    <span id="addPhotoHint">+ Add photo<br>(optional)</span>
                    <img id="addPhotoImg" alt="" hidden>
                </div>
                <input type="file" id="addPhotoInput" accept="image/jpeg,image/png" hidden>
                <div class="admin-modal-hint">Optional — physical passport photos + Aadhaar photocopy are collected at the centre.<br><button type="button" class="admin-ghost-btn" id="addPhotoRemove" hidden>Remove photo</button></div>
            </div>
            <div class="admin-form-grid">
                <label>Full Name *<input id="addName" type="text" autocomplete="off"></label>
                <label>Gender (for photo placeholder)<select id="addGender"><option value="">Not specified</option><option value="male">Male</option><option value="female">Female</option></select></label>
                <label>Parent / Guardian<input id="addGuardian" type="text" autocomplete="off"></label>
                <label>Phone *<input id="addPhone" type="tel" inputmode="numeric" maxlength="10" autocomplete="off"></label>
                <label>Email<input id="addEmail" type="email" autocomplete="off"></label>
                <label>Date of Birth<input id="addDob" type="date"></label>
                <label>Aadhaar last 4 digits (optional)<input id="addAadhaarLast4" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" autocomplete="off" placeholder="Last 4 only"></label>
                <label>Admission Date *<input id="addAdmissionDate" type="date" required></label>
                <label>Qualification<select id="addQual"><option value="">—</option>${ADMIN_QUALIFICATIONS.map(q => `<option>${q}</option>`).join("")}</select></label>
                <label>Course *<select id="addCourse">${courseOptions}</select></label>
                <label>Batch<select id="addBatch"><option>Morning</option><option>Afternoon</option><option>Evening</option></select></label>
                <label>Roll No (optional)<input id="addRoll" type="text" maxlength="20" placeholder="Defaults to admission no."></label>\n                <label>Admission No *<input id="addAdm" type="text" maxlength="10" value="${nextAdmissionNumber()}"></label>
                <label class="admin-edit-wide">Address<input id="addAddress" type="text" autocomplete="off"></label>
                <label class="admin-edit-wide">Note (fee receipt, remarks…)<input id="addNote" type="text" autocomplete="off"></label>
            </div>
            <button type="button" class="admin-save-btn" id="addSaveBtn">Save Student</button>
            <p class="admin-modal-msg" id="addMsg" hidden></p>
        </div>
    `);

    const todayIndia = indiaCalendarDate();
    modal.querySelector("#addAdmissionDate").value = `${todayIndia.year}-${String(todayIndia.month).padStart(2, "0")}-${String(todayIndia.day).padStart(2, "0")}`;
    const box = modal.querySelector("#addPhotoBox");
    const input = modal.querySelector("#addPhotoInput");
    const img = modal.querySelector("#addPhotoImg");
    const hint = modal.querySelector("#addPhotoHint");
    const remove = modal.querySelector("#addPhotoRemove");

    const showPhoto = url => {
        photoData = url || "";
        if (photoData) {
            img.src = photoData;
            img.hidden = false;
            hint.hidden = true;
            remove.hidden = false;
            box.classList.add("has-photo");
        } else {
            img.hidden = true;
            img.removeAttribute("src");
            hint.hidden = false;
            remove.hidden = true;
            box.classList.remove("has-photo");
        }
    };

    box.addEventListener("click", () => input.click());
    box.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            input.click();
        }
    });
    input.addEventListener("change", () => {
        const file = input.files && input.files[0];
        if (!file) return;
        openStudentCropper(file, showPhoto);
        input.value = "";
    });
    remove.addEventListener("click", () => showPhoto(""));

    modal.querySelector("#addSaveBtn").addEventListener("click", async () => {

        const msg = modal.querySelector("#addMsg");
        const btn = modal.querySelector("#addSaveBtn");

        const value = id => (modal.querySelector("#" + id).value || "").trim();

        const fullName = value("addName");
        const phone = value("addPhone");
        const admissionNumber = value("addAdm");
        const aadhaarLast4 = value("addAadhaarLast4");
        const admissionDate = value("addAdmissionDate");
        if (aadhaarLast4 && !/^\d{4}$/.test(aadhaarLast4)) {
            msg.hidden = false; msg.className = "admin-modal-msg err";
            msg.textContent = "Enter exactly 4 Aadhaar digits or leave the field blank.";
            return;
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(admissionDate)) {
            msg.hidden = false; msg.className = "admin-modal-msg err";
            msg.textContent = "Choose the student admission date.";
            return;
        }

        if (fullName.length < 2) {
            msg.hidden = false; msg.className = "admin-modal-msg err";
            msg.textContent = "Enter the student's full name.";
            return;
        }

        if (!/^\d{10}$/.test(phone)) {
            msg.hidden = false; msg.className = "admin-modal-msg err";
            msg.textContent = "Phone must be exactly 10 digits.";
            return;
        }

        const course = modal.querySelector("#addCourse").value;

        if (!course) {
            msg.hidden = false; msg.className = "admin-modal-msg err";
            msg.textContent = "Select a course.";
            return;
        }

        if (!admissionNumber) {
            msg.hidden = false; msg.className = "admin-modal-msg err";
            msg.textContent = "An admission number is required for offline enrolment (next suggested: " + nextAdmissionNumber() + ").";
            return;
        }

        const nowIso = new Date().toISOString();

        btn.disabled = true;
        btn.textContent = "Saving…";

        try {

            await addDoc(collection(db, "applications"), {
                fullName,
                parentName: value("addGuardian"),
                phone,
                guardianPhone: "",
                email: value("addEmail"),
                dob: value("addDob"),
                qualification: modal.querySelector("#addQual").value,
                address: value("addAddress"),
                coursePreference: course,
                batch: modal.querySelector("#addBatch").value,
                source: "Institute — offline enrolment",
                attendanceSetup: "skip",
                attendanceEmail: "",
                attendanceUid: "",
                message: value("addNote"),
                photo: photoData,
                gender: value("addGender"),
                admissionNumber,
                rollNumber: value("addRoll") || admissionNumber,
                admissionDate,
                aadhaarLast4,
                monthlyFees: {},
                feeReminders: {},
                status: "Approved",
                channel: "offline",
                approvedAt: nowIso,
                payment: {
                    status: "paid",
                    amount: ADMISSION_FEE,
                    verified: true,
                    mode: "cash",
                    note: "Fee received at centre (offline enrolment)",
                    updatedAt: nowIso
                },
                createdAt: nowIso
            });

            msg.hidden = false;
            msg.className = "admin-modal-msg ok";
            msg.textContent = "Student saved to the register ✓";
            const wa = document.createElement("button");
            wa.type = "button";
            wa.className = "admin-save-btn";
            wa.style.marginTop = "12px";
            wa.textContent = "Send admission confirmation on WhatsApp ↗";
            wa.addEventListener("click", () => openAdmissionWhatsApp({
                fullName, phone, admissionNumber,
                rollNumber: value("addRoll") || admissionNumber,
                coursePreference: course,
                batch: modal.querySelector("#addBatch").value,
                admissionDate
            }));
            msg.insertAdjacentElement("afterend", wa);

            await loadApplications();
            // Keep the confirmation action visible until the administrator closes the modal.

        } catch (error) {

            msg.hidden = false;
            msg.className = "admin-modal-msg err";
            msg.textContent = "Could not save: " + (error.message || error);

        } finally {
            btn.disabled = false;
            btn.textContent = "Save Student";
        }

    });

}


/* =========================================================
   ADMIN: CSV EXPORT (current tab / filter view)
========================================================= */

function exportAdminCsv() {

    const rows = adminFilteredApps();

    if (!rows.length) {
        return;
    }

    const esc = value => '"' + String(value === undefined || value === null ? "" : value).replace(/"/g, '""') + '"';

    const head = [
        "Admission No", "Name", "Guardian", "Phone", "Email", "DOB",
        "Qualification", "Course", "Batch", "Status", "Source",
        "Admission Fee", "Fee Verified", "Photo", "Applied On",
        "Approved On", "Admin Note"
    ];

    const lines = [head.map(esc).join(",")];

    rows.forEach(({ data: d }) => {

        lines.push([
            d.admissionNumber || "",
            d.fullName,
            d.parentName,
            d.phone,
            d.email,
            d.dob,
            d.qualification,
            d.coursePreference || d.course,
            d.batch,
            d.status || "New",
            d.channel === "offline" ? "Offline (institute)" : "Online",
            d.payment && d.payment.status === "paid" ? "PAID ₹" + ADMISSION_FEE : paymentLabel(d.payment),
            d.payment && d.payment.verified ? "yes" : "no",
            /^data:image\//.test(d.photo || "") ? "yes" : "no",
            formatDate(d.createdAt),
            d.approvedAt ? formatDate(d.approvedAt) : "",
            d.adminNote || ""
        ].map(esc).join(","));

    });

    const blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");

    link.href = URL.createObjectURL(blob);
    link.download = "rehaan-" + (adminState.tab === "enrolled" ? "enrolled" : "applications") + "-" + new Date().toISOString().slice(0, 10) + ".csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(link.href), 8000);

}


function adminField(
    label,
    value,
    wide = false
) {

    const safeValue =
        value === undefined ||
        value === null ||
        String(value).trim() === ""
            ? "—"
            : String(value);


    return `

        <div class="
            application-field
            ${wide ? "application-field-wide" : ""}
        ">

            <span>
                ${escapeHTML(label)}
            </span>

            <strong>
                ${escapeHTML(safeValue)}
            </strong>

        </div>

    `;

}


/* =========================================================
   DELETE APPLICATION
========================================================= */

async function deleteApplication(
    applicationId,
    button
) {

    if (!applicationId) {
        return;
    }


    const confirmed =
        window.confirm(
            "Are you sure you want to permanently delete this application?"
        );


    if (!confirmed) {
        return;
    }


    if (button) {

        button.disabled = true;

        button.textContent =
            "Deleting...";

    }


    try {

        await deleteDoc(
            doc(
                db,
                "applications",
                applicationId
            )
        );


        await loadApplications();


    } catch (error) {

        console.error(
            "Delete application error:",
            error
        );


        window.alert(
            "Could not delete this application.\n\n" +
            (
                error.message ||
                "Firestore denied the delete request."
            )
        );


        if (button) {

            button.disabled = false;

            button.textContent =
                "Delete Application";

        }

    }

}


/* =========================================================
   ADMIN LOGIN
========================================================= */

async function handleAdminLogin(event) {

    event.preventDefault();


    const email =
        getElement("adminEmail")?.value.trim();

    const password =
        getElement("adminPassword")?.value;


    const button =
        getElement("adminLoginButton");


    if (!email || !password) {

        showAdminMessage(
            "error",
            "Please enter your admin email and password."
        );

        return;

    }


    if (button) {

        button.disabled = true;

        button.textContent =
            "Checking Access...";

    }


    try {

        const credentials =
            await signInWithEmailAndPassword(
                auth,
                email,
                password
            );


        const verification =
            await verifyAdmin(
                credentials.user
            );


        if (!verification.authorized) {

            await signOut(auth);


            showAdminMessage(
                "error",
                verification.reason
            );


            if (button) {

                button.disabled = false;

                button.textContent =
                    "Login to Dashboard";

            }

            return;

        }


        showAdminMessage(
            "success",
            "Administrator verified. Loading dashboard..."
        );


        showAdminDashboard();

        await loadApplications();


    } catch (error) {

        console.error(
            "Admin login error:",
            error
        );


        let message =
            "Could not sign in. Please check your email and password.";


        if (
            error.code ===
            "auth/invalid-credential"
        ) {

            message =
                "Invalid admin email or password.";

        } else if (
            error.code ===
            "auth/user-not-found"
        ) {

            message =
                "No Firebase account was found for this email.";

        } else if (
            error.code ===
            "auth/wrong-password"
        ) {

            message =
                "Incorrect admin password.";

        } else if (
            error.code ===
            "auth/too-many-requests"
        ) {

            message =
                "Too many login attempts. Please try again later.";

        }


        showAdminMessage(
            "error",
            message
        );


        if (button) {

            button.disabled = false;

            button.textContent =
                "Login to Dashboard";

        }

    }

}


/* =========================================================
   ADMIN LOGOUT
========================================================= */

async function handleAdminLogout() {

    try {

        await signOut(auth);

        showAdminLogin();

        const form =
            getElement("adminLoginForm");

        if (form) {
            form.reset();
        }


    } catch (error) {

        console.error(
            "Admin logout error:",
            error
        );

    }

}


/* =========================================================
   ADMIN AUTH STATE
========================================================= */

function initAdminAuthentication() {

    const adminPage =
        document.body.classList.contains(
            "admin-page"
        );


    const adminLoginForm =
        getElement("adminLoginForm");


    /*
     * CRITICAL:
     *
     * The main website does not run admin
     * authentication logic.
     *
     * This prevents the admin panel from
     * appearing on index.html.
     */

    if (
        !adminPage ||
        !adminLoginForm
    ) {
        return;
    }


    adminLoginForm.addEventListener(
        "submit",
        handleAdminLogin
    );


    const logoutButton =
        getElement("adminLogoutBtn");


    if (logoutButton) {

        logoutButton.addEventListener(
            "click",
            handleAdminLogout
        );

    }


    const refreshButton =
        getElement("refreshApplications");


    if (refreshButton) {

        refreshButton.addEventListener(
            "click",
            loadApplications
        );

    }


    /*
     * Back to Website is a normal link
     * in admin.html.
     *
     * It does not modify authentication
     * and does not remove admin access.
     */


    onAuthStateChanged(
        auth,
        async user => {

            if (!user) {

                showAdminLogin();

                return;

            }


            const verification =
                await verifyAdmin(user);


            if (!verification.authorized) {

                await signOut(auth);

                showAdminLogin();

                showAdminMessage(
                    "error",
                    verification.reason
                );

                return;

            }


            showAdminDashboard();

            await loadApplications();

        }
    );

}


/* =========================================================
   INITIALIZE MAIN WEBSITE
========================================================= */

function initMainWebsite() {

    // The premium visitor controller initializes only the existing admission services.
    if (document.body.dataset.visitorDesign === "premium") return;

    if (
        document.body.classList.contains(
            "admin-page"
        )
    ) {
        return;
    }


    initMobileNavigation();

    initNavigationHighlight();

    renderCourseGrid();

    populateCourseSelect();

    initCourseModal();


    initPhoneInputs();

    initPhotoUpload();

    initPaymentSuccessDialog();

    initPaymentStep();

    initApplicationForm();

}


/* =========================================================
   INITIALIZE
========================================================= */

document.addEventListener(
    "DOMContentLoaded",
    () => {

        initMainWebsite();

        initAdminAuthentication();

    }
);

// Shared with the premium visitor UI. Payment and persistence functions above
// remain the existing production implementation; the controller owns form steps.
export { submitApplication, processPassportPhoto, setStudentPhoto, initPhoneInputs,
    initPaymentStep, initPaymentResume, initPaymentSuccessDialog };
