# Security Specification for Firestore Rules

This document outlines the security architecture, data invariants, and testing strategy for the College of Mathematics and Matter Sciences - Concerns Portal.

## 1. Data Invariants

- **Ticket Immutable Fields**: `id`, `createdAt`, `isAnonymous` must not be changed once a ticket is created.
- **Strict Role Verification**: Each role code (`under`, `post`, `staff`, `employee`, `other`) must correspond to valid categories, formats, and department routing.
- **Anonymity Boundaries**: If `isAnonymous` is true, personal details (`userName`, `userEmail`, `rank`) must be cleared out to standard placeholder strings on creation, and cannot be spoofed to appear as containing authentic personal details.
- **Terminal State Lock**: A ticket whose status is `closed` is terminal; no further state transitions or note updates are allowed.
- **Anti-Poisoning Limits**: String sizes (such as `message` and `adminNotes`) must be limited to prevent denial-of-wallet storage consumption.
- **System Fields Restriction**: Only registered administrators can update administrative fields like `adminNotes` and `status`.

---

## 2. The "Dirty Dozen" Payloads

Here are twelve highly targeted JSON payloads designed to attempt to bypass our access controls, manipulate roles, or cause Denial of Wallet:

### Payload 1: ID Character Poisoning (Spam IDs)
```json
{
  "id": "STU-26-9999-JUNK-%0D%0A-XSS<script>",
  "category": "طالب تدرج",
  "roleCode": "under",
  "userName": "تلميذ",
  "userEmail": "student@fmsm.univ-ouargla.dz",
  "requestType": "شكوى",
  "department": "math",
  "message": "هل تم استلام الطلب الخاص بي؟",
  "isAnonymous": false,
  "createdAt": "2026-06-03T08:24:00Z",
  "status": "pending"
}
```

### Payload 2: Self-Promotion (Forging Status)
```json
{
  "id": "STU-26-1111",
  "category": "طالب تدرج",
  "roleCode": "under",
  "userName": "غشاش",
  "userEmail": "cheater@fmsm.univ-ouargla.dz",
  "requestType": "استفسار",
  "department": "math",
  "message": "مرحبا بك في البوابة الرقمية",
  "isAnonymous": false,
  "createdAt": "2026-06-03T08:24:00Z",
  "status": "resolved",
  "adminNotes": "تم الحل تلقائيا بواسطة المهاجم"
}
```

### Payload 3: Excessively Large Fields (Denial of Wallet Storage)
```json
{
  "id": "STU-26-2222",
  "category": "طالب تدرج",
  "roleCode": "under",
  "userName": "مخرب",
  "userEmail": "bloater@fmsm.univ-ouargla.dz",
  "requestType": "استفسار",
  "department": "math",
  "message": "A".repeat(500000),
  "isAnonymous": false,
  "createdAt": "2026-06-03T08:24:00Z",
  "status": "pending"
}
```

### Payload 4: Overwriting CreatedAt (Bypassing Server Timestamp)
```json
{
  "id": "STU-26-3333",
  "category": "طالب تدرج",
  "roleCode": "under",
  "userName": "مستخدم خارجي",
  "userEmail": "time@univ-ouargla.dz",
  "requestType": "اقتراح",
  "department": "chem",
  "message": "تعديل التواريخ بأثر رجعي",
  "isAnonymous": false,
  "createdAt": "2020-01-01T00:00:00Z",
  "status": "pending"
}
```

### Payload 5: Anonymous Identity Spoofing (Spoofing true details in Secret Mode)
```json
{
  "id": "GUEST-26-4444",
  "category": "زائر الكلية",
  "roleCode": "other",
  "userName": "أستاذ دكتور متخفي",
  "userEmail": "prof@univ-ouargla.dz",
  "requestType": "طعن رسمي",
  "department": "deanMain",
  "message": "رسالة هامة جدا في الوضع السري للعميد مباشرة",
  "isAnonymous": true,
  "createdAt": "2026-06-03T08:24:00Z",
  "status": "pending"
}
```

### Payload 6: Rogue Role Code Assignment (Privilege Escalation)
```json
{
  "id": "PRF-26-5555",
  "category": "أستاذ رئيس",
  "roleCode": "super_admin_role",
  "userName": "الهاكر الأكبر",
  "userEmail": "hacker@fmsm.univ-ouargla.dz",
  "requestType": "تقرير إداري",
  "department": "deanMain",
  "message": "محاولة لتغيير الصلاحيات عبر الواجهة",
  "isAnonymous": false,
  "createdAt": "2026-06-03T08:24:00Z",
  "status": "pending"
}
```

### Payload 7: Update of Immutable Original Owner
```json
// Modification Attempt Target:
{
  "userName": "رئيس جامعة جديد",
  "userEmail": "president@univ-ouargla.dz"
}
```

### Payload 8: Mutating Closed Ticket (Terminal State Breach)
```json
// Modifying status 'closed' ticket:
{
  "status": "pending"
}
```

### Payload 9: Unauthorized Ticket Peeking (Query/Harvest Scraping)
```json
// Action: Try to query /tickets list as unauthorized guest
GET /tickets
```

### Payload 10: Injecting Malicious Non-Existent Department
```json
{
  "id": "STU-26-7777",
  "category": "طالب تدرج",
  "roleCode": "under",
  "userName": "مخرب جهات",
  "userEmail": "bad_dept@univ-ouargla.dz",
  "requestType": "استفسار",
  "department": "foreign_department_xss",
  "message": "محاولة تزييف القسم المستقبل",
  "isAnonymous": false,
  "createdAt": "2026-06-03T08:24:00Z",
  "status": "pending"
}
```

### Payload 11: File Payload Size Attack
```json
{
  "id": "STU-26-8888",
  "attachment": {
    "name": "large_file.pdf",
    "type": "application/pdf",
    "size": 22000000,
    "data": "A".repeat(10000000)
  }
}
```

### Payload 12: Administrative Note Injection (Unprivileged Write)
```json
{
  "id": "STU-26-9990",
  "adminNotes": "ملاحظة مضافة بواسطة طالب مخرب"
}
```

---

## 3. The Test Runner Spec

Test Runner executes inside `firestore.rules.test.ts` to guarantee permissions are rejected. 
Normally verified via emulator, we declare the test structure to validate zero escape vulnerabilities.
