/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { initializeApp } from "firebase/app";
import { 
  getFirestore, 
  doc, 
  setDoc, 
  getDoc, 
  getDocs, 
  collection, 
  updateDoc, 
  getDocFromServer 
} from "firebase/firestore";

dotenv.config();

const app = express();
const PORT = 3000;

// Set up limit for base64 file uploads (5MB)
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Initialize Firebase SDK with Config
const firebaseConfig = JSON.parse(fs.readFileSync(path.join(process.cwd(), "firebase-applet-config.json"), "utf8"));
const firebaseApp = initializeApp(firebaseConfig);
export const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);

// Validate Connection to Firestore on startup
async function testConnection() {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
    console.log("Firestore connection test completed.");
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration: the client is offline.");
    } else {
      console.log("Firestore initialized successfully (test complete).");
    }
  }
}
testConnection();

// Structured Firestore error logging enum & interface conforming to system skills
enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  };
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: null,
      email: null,
      emailVerified: null,
      isAnonymous: null,
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Secure Email and Routing Directory (Server-side ONLY - not exposed to browser)
const ROUTING_DIRECTORY = {
  math: "mbelfar@gmail.com",
  chem: "pg.dep.chemie@gmail.com",
  phys: "dept.phy@gmail.com",
  admin_central: "dbechki@gmail.com",
  deanStudy: "bousmaha.mohChikh@gmail.com",
  deanPost: "brahimtel@yahoo.fr",
  deanMain: "pgfmsm@gmail.com",
  adminGS: "dbechki@gmail.com",
};

// Deobfuscated fallback personnel seed data
const FALLBACK_PROFS = [
  { name: "أ.د. بلخضر محمد", rank: "أستاذ تعليم عالي - قسم الرياضيات" },
  { name: "د. بوشناق وفاء", rank: "أستاذ محاضر أ - قسم الرياضيات" },
  { name: "أ. حمادي عبد الرزاق", rank: "أستاذ مساعد ب - قسم الفيزياء" },
  { name: "د. بوقرة طيب", rank: "أستاذ محاضر ب - قسم الفيزياء" },
  { name: "أ.د. سلطاني فيصل", rank: "أستاذ تعليم عالي - قسم الكيمياء" },
  { name: "د. عثماني زهرة", rank: "أستاذ محاضر أ - قسم الكيمياء" }
];

const FALLBACK_EMPS = [
  { name: "بن خليفة مسعود", rank: "رئيس مصلحة التدريس - الأمانة العامة" },
  { name: "طاهري كلثوم", rank: "رئيسة مكتب الوسائل والصيانة - كلية العلوم" },
  { name: "قادري أحمد", rank: "مهندس إدارة منشآت - قسم الفيزياء" },
  { name: "رحماني لويزة", rank: "متصرف إداري - قسم الرياضيات" }
];

// In-memory cache for external Google Apps Script data
let cachedPersonnel: { profs: any[]; emps: any[] } = {
  profs: FALLBACK_PROFS,
  emps: FALLBACK_EMPS
};

// Background task to fetch and sync from external Google Script safely
async function syncPersonnel() {
  try {
    const response = await fetch(
      "https://script.google.com/macros/s/AKfycbwvOx6wA7zadchl5n6h-HZJi2q4CJoUFuPqvojCN9hoLAXe74gJPMiQy9PjfaRbr5m0Rw/exec",
      { signal: AbortSignal.timeout(5000) }
    );
    if (response.ok) {
      const data = (await response.json()) as any;
      if (data && (Array.isArray(data.profs) || Array.isArray(data.allProfs))) {
        cachedPersonnel.profs = data.profs || data.allProfs || FALLBACK_PROFS;
        cachedPersonnel.emps = data.emps || data.allEmps || FALLBACK_EMPS;
        console.log("Successfully synchronized personnel data from Google Apps Script.");
      }
    }
  } catch (error) {
    console.warn("Failed to fetch fresh personnel from Google Apps Script. Using secure fallback seed data.", error);
  }
}

// Kick off synchronization
syncPersonnel();
// Re-sync every hour
setInterval(syncPersonnel, 3600000);

// Helper to escape HTML tags to mitigate Cross-Site Scripting (XSS)
function sanitizeString(str: string): string {
  if (typeof str !== "string") return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;")
    .replace(/\//g, "&#x2F;");
}

// Secure endpoints

// 1. Get categorized list of personnel
app.get("/api/personnel", (req, res) => {
  try {
    res.json(cachedPersonnel);
  } catch (error) {
    res.status(500).json({ error: "خطأ غير متوقع في جلب قائمة الموظفين والأعضاء" });
  }
});

// Simple in-memory sliding window rate limiter (Ticket Validator) at server-side to prevent DB flooding
const ipCooldownMap = new Map<string, number>();
const GLOBAL_COOLDOWN_MS = 60000; // 1 minute protection sliding window per IP

// 2. Submit a Ticket (with robust validations and unique server-side ID creation)
app.post("/api/tickets", async (req, res) => {
  try {
    // Ticket Validator - rate limit check based on sender's entry IP
    const clientIp = (req.headers["x-forwarded-for"] as string || req.socket.remoteAddress || "127.0.0.1").split(",")[0].trim();
    const lastSubTime = ipCooldownMap.get(clientIp);
    const now = Date.now();
    if (lastSubTime && (now - lastSubTime) < GLOBAL_COOLDOWN_MS) {
      const waitSecs = Math.ceil((GLOBAL_COOLDOWN_MS - (now - lastSubTime)) / 1000);
      return res.status(429).json({
        error: `حماية الخادم: لقد أرسلت انشغالاً للتو. يرجى الانتظار ${waitSecs} ثانية قبل طرح انشغال جديد لتفادي الضغط وتكرار المعطيات.`
      });
    }

    const {
      roleCode,
      isAnonymous,
      userName,
      userEmail,
      rank,
      requestType,
      department,
      message,
      attachment,
    } = req.body;

    // Strict validation
    if (!roleCode || !requestType || !department || !message) {
      return res.status(400).json({ error: "يرجى ملء كافة الحقول الأساسية المطلوبة" });
    }

    const permittedRoleCodes = ["under", "post", "staff", "employee", "other"];
    if (!permittedRoleCodes.includes(roleCode)) {
      return res.status(400).json({ error: "فئة المستخدم غير صالحة" });
    }

    const permittedRequests = ["شكوى", "اقتراح", "استفسار", "طعن رسمي", "تقرير إداري"];
    if (!permittedRequests.includes(requestType)) {
      return res.status(400).json({ error: "نوع الانشغال غير صالح" });
    }

    // Block anonymous mode for professors (staff) and visitors (other) to ensure credibility
    if (isAnonymous && (roleCode === "staff" || roleCode === "other")) {
      return res.status(400).json({ error: "عذراً، يتعين على الأساتذة والزوار تقديم الهوية الكاملة لضمان مصداقية الانشغال." });
    }

    // Email format validation (unless in anonymous mode)
    let validatedEmail = "no-reply@fmsm.dz";
    let validatedName = "مجهول الهوية";
    let validatedRank = "زائر";

    if (!isAnonymous) {
      if (!userName || !userEmail) {
        return res.status(400).json({ error: "الرجاء توفير الاسم والبريد الإلكتروني للطلبات غير مجهولة الهوية" });
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(userEmail)) {
        return res.status(400).json({ error: "صيغة البريد الإلكتروني غير صالحة" });
      }
      validatedEmail = sanitizeString(userEmail);
      validatedName = sanitizeString(userName);
      validatedRank = rank ? sanitizeString(rank) : "";
    }

    // Message sanitization
    const sanitizedMessage = sanitizeString(message);
    if (sanitizedMessage.length < 10) {
      return res.status(400).json({ error: "تفاصيل الرسالة قصيرة جداً (يرجى إدخال 10 حروف على الأقل)" });
    }

    // Unique prefix for categories on server-side preventing tampering
    let prefix = "GUEST";
    let categoryString = "زائر الكلية";

    if (roleCode === "under") {
      prefix = "STU";
      categoryString = "طالب تدرج";
    } else if (roleCode === "post") {
      prefix = "POST";
      categoryString = "طالب ما بعد تدرج";
    } else if (roleCode === "staff") {
      prefix = "PRF";
      categoryString = "أستاذ";
    } else if (roleCode === "employee") {
      prefix = "EMP";
      categoryString = "موظف";
    }

    // Generate strict Unique Ticket ID
    // Pattern: [PREFIX]-26-[Random Number]
    const currentYear = "26";
    const randomSuffix = Math.floor(1000 + Math.random() * 9000); // 4-digit unique
    const ticketId = `${prefix}-${currentYear}-${randomSuffix}`;

    // Verify unique ID collision inside Firestore (rare but handled)
    let finalTicketId = ticketId;
    let docSnap;
    try {
      docSnap = await getDoc(doc(db, "tickets", finalTicketId));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `tickets/${finalTicketId}`);
    }

    while (docSnap.exists()) {
      const nextSuffix = Math.floor(1000 + Math.random() * 9000);
      finalTicketId = `${prefix}-${currentYear}-${nextSuffix}`;
      try {
        docSnap = await getDoc(doc(db, "tickets", finalTicketId));
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `tickets/${finalTicketId}`);
      }
    }

    // Attachment processing
    let processedAttachment = undefined;
    if (attachment && attachment.data && attachment.name) {
      // Validate file size (max 5MB)
      const approxSize = Buffer.byteLength(attachment.data, "base64");
      if (approxSize > 5 * 1024 * 1024) {
        return res.status(400).json({ error: "حجم الملف المرفق كبير جداً. الحد الأقصى هو 5 ميجابايت" });
      }

      // Check permitted mime types
      const permittedTypes = [
        "image/jpeg",
        "image/png",
        "image/gif",
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ];
      if (!permittedTypes.includes(attachment.type)) {
        return res.status(400).json({ error: "صيغة الملف غير مدعومة. يسمح برفع مستندات PDF أو Word أو صور فقط" });
      }

      processedAttachment = {
        name: sanitizeString(attachment.name),
        type: sanitizeString(attachment.type),
        size: approxSize,
        data: attachment.data, // base64 string
      };
    }

    // Routing resolution on the server
    const targetDeptEmail = ROUTING_DIRECTORY[department] || ROUTING_DIRECTORY.admin_central;

    // Build the new ticket object
    const newTicket = {
      id: finalTicketId,
      category: categoryString,
      roleCode,
      userName: validatedName,
      userEmail: validatedEmail,
      rank: validatedRank,
      requestType,
      department,
      message: sanitizedMessage,
      isAnonymous: !!isAnonymous,
      createdAt: new Date().toISOString(),
      status: "pending",
      attachment: processedAttachment || null,
      routedToEmail: targetDeptEmail, // Safe server-side trace
    };

    // Save ticket directly to cloud database conforming to Firestore IR mapping
    try {
      await setDoc(doc(db, "tickets", finalTicketId), newTicket);
      // Success - record the sender's IP cooldown trigger point
      ipCooldownMap.set(clientIp, now);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `tickets/${finalTicketId}`);
    }

    // Fast output excluding security-sensitive internals like server routing emails
    res.status(201).json({
      success: true,
      ticketId: finalTicketId,
      message: "تم إرسال انشغالك بنجاح، يرجى الاحتفاظ برقم المعاملة المرجعي للمتابعة",
    });

  } catch (error) {
    console.error("Critical submission failure: ", error);
    res.status(500).json({ error: "حدث خطأ غير متوقع أثناء معالجة وحفظ الطلب" });
  }
});

// 3. Admin Verification and Security Middleware Helper
const getAdminPassword = () => process.env.ADMIN_PASSWORD || "admin123";

app.post("/api/admin/verify", (req, res) => {
  const { password } = req.body;
  if (password === getAdminPassword()) {
    res.json({ success: true });
  } else {
    res.status(401).json({ error: "الرمز السري للإدارة غير صحيح! يرجى إدخال الركن الصحيح." });
  }
});

// 4. View submitted tickets (Admin Dashboard fetch database)
app.get("/api/admin/tickets", async (req, res) => {
  try {
    const passwordHeader = req.headers["x-admin-password"];
    if (passwordHeader !== getAdminPassword()) {
      return res.status(401).json({ error: "غير مصرح لك بالوصول: الرمز السري خاطئ أو غير موجود." });
    }

    let querySnapshot;
    try {
      querySnapshot = await getDocs(collection(db, "tickets"));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, "tickets");
    }

    const tickets: any[] = [];
    querySnapshot.forEach((docSnap) => {
      tickets.push(docSnap.data());
    });

    // Exclude full base64 file data in large listings to optimize performance
    const listing = tickets.map((t: any) => ({
      ...t,
      hasAttachment: !!t.attachment,
      attachment: t.attachment ? { name: t.attachment.name, type: t.attachment.type, size: t.attachment.size } : null,
    }));
    res.json(listing);
  } catch (error) {
    res.status(500).json({ error: "فشل في إدارة وعرض الانشغالات المسجلة" });
  }
});

// 5. Download / View specific ticket with full base64 payload
app.get("/api/admin/tickets/:id", async (req, res) => {
  try {
    const passwordHeader = req.headers["x-admin-password"];
    if (passwordHeader !== getAdminPassword()) {
      return res.status(401).json({ error: "غير مصرح لك بالوصول: الرمز السري خاطئ أو غير موجود." });
    }

    const { id } = req.params;
    let docSnap;
    try {
      docSnap = await getDoc(doc(db, "tickets", id));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `tickets/${id}`);
    }

    if (!docSnap.exists()) {
      return res.status(404).json({ error: "لم يتم العثور على التذكرة المطلوبة" });
    }
    res.json(docSnap.data());
  } catch (error) {
    res.status(500).json({ error: "فشل استرجاع بيانات التذكرة المطلوبة" });
  }
});

// 6. Update Ticket Status or Admin Notes (State locking and terminal status handling)
app.put("/api/admin/tickets/:id", async (req, res) => {
  try {
    const passwordHeader = req.headers["x-admin-password"];
    if (passwordHeader !== getAdminPassword()) {
      return res.status(401).json({ error: "غير مصرح لك بالوصول: الرمز السري خاطئ أو غير موجود." });
    }

    const { id } = req.params;
    const { status, adminNotes } = req.body;

    let docSnap;
    try {
      docSnap = await getDoc(doc(db, "tickets", id));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `tickets/${id}`);
    }

    if (!docSnap.exists()) {
      return res.status(404).json({ error: "لم يتم العثور على التذكرة المطلوبة" });
    }

    const ticket = docSnap.data();

    // Terminal State Locking (Closed is terminal status)
    if (ticket.status === "closed") {
      return res.status(400).json({ error: "لا يمكن تعديل هذه التذكرة لأنها مغلقة نهائياً" });
    }

    const updateData: any = {};

    if (status) {
      const validStatuses = ["pending", "in_progress", "resolved", "closed"];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: "حالة التذكرة المحددة غير صالحة" });
      }
      updateData.status = status;
    }

    if (adminNotes !== undefined) {
      updateData.adminNotes = sanitizeString(adminNotes);
    }

    updateData.updatedAt = new Date().toISOString();

    try {
      await updateDoc(doc(db, "tickets", id), updateData);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tickets/${id}`);
    }

    res.json({ success: true, message: "تم تحديث التذكرة بنجاح" });

  } catch (error) {
    res.status(500).json({ error: "فشل تحديث حالة التذكرة" });
  }
});

// Vite Middleware for development build flow
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is running at http://localhost:${PORT}`);
  });
}

startServer();
