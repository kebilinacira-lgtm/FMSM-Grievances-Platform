/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { 
  Building2, 
  HelpCircle, 
  FileText, 
  PlusCircle, 
  CheckCircle2, 
  FileCode, 
  Paperclip, 
  User, 
  Mail, 
  ChevronRight, 
  Briefcase, 
  Lock, 
  Unlock, 
  AlertTriangle, 
  X, 
  Calendar, 
  RefreshCw, 
  Search, 
  FileCheck, 
  Download, 
  ExternalLink,
  ShieldCheck,
  Eye,
  LogOut,
  Info
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Ticket, RoleCode, RequestType, DepartmentCode, Personnel } from "./types";

export default function App() {
  // Set page to RTL dir
  useEffect(() => {
    document.documentElement.dir = "rtl";
    document.documentElement.lang = "ar";
  }, []);

  // Form states
  const [roleCode, setRoleCode] = useState<RoleCode>("under");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [rank, setRank] = useState("");
  const [requestType, setRequestType] = useState<RequestType>("استفسار");
  const [department, setDepartment] = useState<DepartmentCode>("math");
  const [message, setMessage] = useState("");
  
  // File upload state
  const [attachment, setAttachment] = useState<{
    name: string;
    type: string;
    size: number;
    data: string; // base64
  } | null>(null);

  // Lists from server
  const [personnelList, setPersonnelList] = useState<{ profs: Personnel[]; emps: Personnel[] }>({
    profs: [],
    emps: []
  });

  // UI state
  const [submitting, setSubmitting] = useState(false);
  const [backendError, setBackendError] = useState<string | null>(null);
  const [successResponse, setSuccessResponse] = useState<{ ticketId: string; message: string } | null>(null);
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [adminTickets, setAdminTickets] = useState<any[]>([]);
  const [adminSearchQuery, setAdminSearchQuery] = useState("");
  const [adminDeptFilter, setAdminDeptFilter] = useState("all");
  const [adminTypeFilter, setAdminTypeFilter] = useState("all");
  const [adminStatusFilter, setAdminStatusFilter] = useState("all");
  const [selectedTicket, setSelectedTicket] = useState<any | null>(null);
  const [updatingTicketStatus, setUpdatingTicketStatus] = useState(false);
  const [adminNotesText, setAdminNotesText] = useState("");
  const [showStatusCheckModal, setShowStatusCheckModal] = useState(false);
  const [checkTicketIdQuery, setCheckTicketIdQuery] = useState("");
  const [checkedTicketResult, setCheckedTicketResult] = useState<any | null>(null);
  const [checkingTicketLocal, setCheckingTicketLocal] = useState(false);

  // Rate Limiting Cooldown State (Ticket Validator)
  const [cooldownRemaining, setCooldownRemaining] = useState<number>(0);

  // Check and run rate limiter countdown from LocalStorage
  useEffect(() => {
    const checkCooldown = () => {
      const lastTimeStr = localStorage.getItem("last_submitted_ticket_time");
      if (lastTimeStr) {
        const lastTime = parseInt(lastTimeStr, 10);
        if (!isNaN(lastTime)) {
          const elapsed = Math.floor((Date.now() - lastTime) / 1000);
          const remaining = 180 - elapsed; // 3 minutes cooldown (180s)
          if (remaining > 0) {
            setCooldownRemaining(remaining);
            return remaining;
          }
        }
      }
      setCooldownRemaining(0);
      return 0;
    };

    const initialRemaining = checkCooldown();
    if (initialRemaining > 0) {
      const interval = setInterval(() => {
        const rem = checkCooldown();
        if (rem <= 0) {
          clearInterval(interval);
        }
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [successResponse]);

  // File Input Ref
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load personnel lists from back-end on startup/tab switch
  useEffect(() => {
    fetch("/api/personnel")
      .then((res) => res.json())
      .then((data) => {
        if (data && (data.profs || data.emps)) {
          setPersonnelList(data);
        }
      })
      .catch((err) => console.error("Error loading secure personnel list:", err));
  }, []);

  // Update dynamic lists when user changes category
  useEffect(() => {
    // Clear auto-fills when switching tabs
    setUserName("");
    setUserEmail("");
    setRank("");
    setIsAnonymous(false);
    
    // Auto-prepopulate parameters depending on role rules
    if (roleCode === "employee") {
      setDepartment("admin_central");
    } else if (roleCode === "other") {
      setDepartment("deanMain");
    } else {
      setDepartment("math");
    }
  }, [roleCode]);

  // Handle specific auto-complete choices
  const handleNameSelection = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.value;
    setUserName(selected);

    // Auto find match in database to retrieve real Rank and Department
    const currentDataset = roleCode === "staff" ? personnelList.profs : personnelList.employee ? personnelList.emps : [];
    const matched = currentDataset.find(p => p.name === selected);
    if (matched) {
      setRank(matched.rank);
    }
  };

  // Convert uploaded files to base64
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert("عذراً، هذا الملف كبير جداً. الحد الأقصى المسموح به هو 5 ميجابايت.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const base64Data = (reader.result as string).split(",")[1];
      setAttachment({
        name: file.name,
        type: file.type,
        size: file.size,
        data: base64Data
      });
    };
    reader.onerror = () => {
      alert("فشل في قراءة الملف المختار، يرجى المحاولة مرة أخرى.");
    };
    reader.readAsDataURL(file);
  };

  // Drag and Drop support
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert("عذراً، هذا الملف كبير جداً. الحد الأقصى المسموح به هو 5 ميجابايت.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const base64Data = (reader.result as string).split(",")[1];
      setAttachment({
        name: file.name,
        type: file.type,
        size: file.size,
        data: base64Data
      });
    };
    reader.readAsDataURL(file);
  };

  // Reset core submission state
  const handleResetForm = () => {
    setUserName("");
    setUserEmail("");
    setRank("");
    setMessage("");
    setAttachment(null);
    setSuccessResponse(null);
    setBackendError(null);
  };

  // Dynamic role title in Arabic
  const getArabicRoleString = (code: RoleCode) => {
    switch (code) {
      case "under": return "طالب تدرج";
      case "post": return "طالب ما بعد تدرج";
      case "staff": return "أستاذ";
      case "employee": return "موظف";
      case "other": return "زائر الكلية";
    }
  };

  // Form submission logic
  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setBackendError(null);

    // Ticket Validator / Rate Limiting - check if user is in cooldown period
    const lastTimeStr = localStorage.getItem("last_submitted_ticket_time");
    if (lastTimeStr) {
      const lastTime = parseInt(lastTimeStr, 10);
      if (!isNaN(lastTime)) {
        const elapsed = Math.floor((Date.now() - lastTime) / 1000);
        if (elapsed < 180) {
          const remaining = 180 - elapsed;
          setBackendError(`تنبيه الحماية: يرجى الانتظار ${remaining} ثانية إضافية قبل إرسال انشغال آخر لتجنب تكرار وإغراق قاعدة البيانات.`);
          setSubmitting(false);
          return;
        }
      }
    }

    // Build values payload
    const payload = {
      roleCode,
      isAnonymous,
      userName: isAnonymous ? "مجهول الهوية" : userName,
      userEmail: isAnonymous ? "no-reply@fmsm.dz" : userEmail,
      rank: isAnonymous ? "زائر" : rank,
      requestType,
      department,
      message,
      attachment: attachment || undefined
    };

    try {
      const response = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const responseData = await response.json();

      if (!response.ok) {
        throw new Error(responseData.error || "فشلت عملية الإرسال، يرجى مراجعة الحقول");
      }

      setSuccessResponse({
        ticketId: responseData.ticketId,
        message: responseData.message
      });
      
      // Store current timestamp into clients LocalStorage to activate the high-performance Ticket Validator
      localStorage.setItem("last_submitted_ticket_time", String(Date.now()));
      
      // Keep state clean on clean success
      setMessage("");
      setAttachment(null);
    } catch (err: any) {
      setBackendError(err.message || "حدث خطأ أثناء معالجة وحفظ الطلب");
    } finally {
      setSubmitting(false);
    }
  };

  // Local administrative authentication check
  const handleAdminAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBackendError(null);
    try {
      const response = await fetch("/api/admin/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: adminPassword })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        setIsAdminAuthenticated(true);
        setBackendError(null);
        fetchAdminTickets(adminPassword);
      } else {
        setBackendError(data.error || "الرمز المرجعي للإدارة غير صحيح! يرجى إدخال رمز صحيح.");
      }
    } catch (err: any) {
      setBackendError("فشل الاتصال بالخادم للتحقق من الرمز السري.");
    }
  };

  // Admin: Fetch all historical database records
  const fetchAdminTickets = (pwd?: string) => {
    const activePwd = pwd || adminPassword;
    fetch("/api/admin/tickets", {
      headers: {
        "x-admin-password": activePwd
      }
    })
      .then((res) => {
        if (!res.ok) throw new Error("تعذر جلب التذاكر: رمز المرور خاطئ");
        return res.json();
      })
      .then((data) => {
        if (Array.isArray(data)) {
          // Sort by newest first
          setAdminTickets(data.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
        }
      })
      .catch((err) => console.error("Error loading admin collection:", err));
  };

  // Admin: Load full metadata and file attached to specific ticket
  const viewTicketFullDetails = (id: string) => {
    fetch(`/api/admin/tickets/${id}`, {
      headers: {
        "x-admin-password": adminPassword
      }
    })
      .then(res => {
        if (!res.ok) throw new Error("فشل جلب تفاصيل التذكرة المطلوبة");
        return res.json();
      })
      .then(data => {
        setSelectedTicket(data);
        setAdminNotesText(data.adminNotes || "");
      })
      .catch(err => {
        alert("فشل جلب تفاصيل التذكرة المطلوبة: تأكد من رمز لوحة التحكم.");
      });
  };

  // Admin: Update Status and Note with state locking
  const handleUpdateTicketStatus = async (newStatus: string) => {
    if (!selectedTicket) return;
    setUpdatingTicketStatus(true);
    try {
      const response = await fetch(`/api/admin/tickets/${selectedTicket.id}`, {
        method: "PUT",
        headers: { 
          "Content-Type": "application/json",
          "x-admin-password": adminPassword
        },
        body: JSON.stringify({
          status: newStatus,
          adminNotes: adminNotesText
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "فشل تحديث الحالة");
      }

      alert("تم تحديث حالة التذكرة وحفظها بنجاح!");
      // Refresh current states
      viewTicketFullDetails(selectedTicket.id);
      fetchAdminTickets();
    } catch (err: any) {
      alert(err.message || "حدث خطأ غير متوقع");
    } finally {
      setUpdatingTicketStatus(false);
    }
  };

  // Status check lookup
  const handleCheckTicketStatus = async () => {
    if (!checkTicketIdQuery.trim()) return;
    setCheckingTicketLocal(true);
    setCheckedTicketResult(null);

    try {
      const response = await fetch(`/api/admin/tickets/${checkTicketIdQuery.trim()}`);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "التذكرة غير موجودة");
      }
      setCheckedTicketResult(data);
    } catch (err: any) {
      alert("عذراً، لم نتمكن من العثور على تذكرة بهذا الرقم المرجعي. يرجى مراجعة الرقم.");
    } finally {
      setCheckingTicketLocal(false);
    }
  };

  // Helper labels translations
  const requestTypeNameMap = {
    "شكوى": "⚠️ تقديم شكوى",
    "اقتراح": "💡 تقديم اقتراح جبار",
    "استفسار": "❓ استفسار بيداغوجي",
    "طعن رسمي": "📑 تقديم طعن رسمي",
    "تقرير إداري": "📋 تقرير إداري",
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <span className="bg-yellow-100 text-yellow-800 text-xs font-bold px-3 py-1 rounded-full border border-yellow-200">⏳ في جدار الانتظار</span>;
      case "in_progress":
        return <span className="bg-blue-100 text-blue-800 text-xs font-bold px-3 py-1 rounded-full border border-blue-200">⚙️ قيد المراجعة</span>;
      case "resolved":
        return <span className="bg-green-100 text-green-800 text-xs font-bold px-3 py-1 rounded-full border border-green-200">✨ تم حل الإشكال</span>;
      case "closed":
        return <span className="bg-slate-100 text-slate-800 text-xs font-bold px-3 py-1 rounded-full border border-slate-200">🔒 مغلقة نهائياً</span>;
      default:
        return null;
    }
  };

  const departmentNameMap: Record<string, string> = {
    "math": "قسم الرياضيات",
    "chem": "قسم الكيمياء",
    "phys": "قسم الفيزياء",
    "admin_central": "الأمانة العامة / الإدارة المركزية",
    "deanStudy": "نيابة العمادة للدراسات",
    "deanPost": "نيابة العمادة لما بعد التدرج",
    "deanMain": "مكتب عميد الكلية",
    "adminGS": "مكتب الأمين العام",
  };

  // Filter admin list
  const filteredTickets = adminTickets.filter(ticket => {
    const matchesSearch = ticket.id.toLowerCase().includes(adminSearchQuery.toLowerCase()) || 
                          ticket.userName.toLowerCase().includes(adminSearchQuery.toLowerCase()) || 
                          ticket.message.toLowerCase().includes(adminSearchQuery.toLowerCase());
    
    const matchesDept = adminDeptFilter === "all" || ticket.department === adminDeptFilter;
    const matchesType = adminTypeFilter === "all" || ticket.requestType === adminTypeFilter;
    const matchesStatus = adminStatusFilter === "all" || ticket.status === adminStatusFilter;
    
    return matchesSearch && matchesDept && matchesType && matchesStatus;
  });

  return (
    <div className="w-full max-w-7xl mx-auto px-4 py-8 md:py-12 select-none">
      
      {/* Dynamic Header */}
      <div className="flex flex-col md:flex-row items-center justify-between mb-8 pb-6 border-b border-slate-200 gap-4">
        <div className="text-right">
          <div className="flex items-center gap-3">
            <div className="bg-blue-800 p-2 text-white rounded-2xl shadow-md">
              <Building2 className="w-8 h-8" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-extrabold text-blue-900 tracking-tight">كلية الرياضيات وعلوم المادة</h1>
              <p className="text-slate-500 text-sm mt-1">جامعة قاصدي مرباح ورقلة - بوابة الاستقبال وإدارة الانشغالات الآمنة</p>
            </div>
          </div>
        </div>

        {/* Floating Actions */}
        <div className="flex items-center gap-3 flex-wrap">
          <button 
            type="button" 
            onClick={() => {
              setShowStatusCheckModal(true);
              setCheckedTicketResult(null);
              setCheckTicketIdQuery("");
            }}
            className="flex items-center gap-2 bg-slate-800 text-white font-bold px-5 py-3 rounded-xl shadow-sm text-sm hover:bg-slate-900 transition"
          >
            <Search className="w-4 h-4" />
            <span>تتبع وضعية تذكرة</span>
          </button>

          <button 
            type="button" 
            onClick={() => {
              setIsAdminMode(!isAdminMode);
              setBackendError(null);
            }} 
            className={`flex items-center gap-2 font-bold px-5 py-3 rounded-xl shadow-sm text-sm transition ${
              isAdminMode 
                ? "bg-amber-600 text-white hover:bg-amber-700" 
                : "bg-white text-blue-900 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            {isAdminMode ? <Briefcase className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
            <span>{isAdminMode ? "الرجوع للبوابة" : "لوحة تحكم الإدارة"}</span>
          </button>
        </div>
      </div>

      {/* Admin Interface Panel */}
      {isAdminMode ? (
        <div className="bg-white rounded-3xl shrink-0 p-6 md:p-10 border border-slate-200 shadow-xl min-h-[600px] animate-slide-up" dir="rtl">
          <div className="flex items-center justify-between border-b pb-6 mb-6">
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-7 h-7 text-blue-900" />
                <span>لوحة التحكم وتدقيق الطلبات الرقمية</span>
              </h2>
              <p className="text-slate-500 text-sm mt-1">إمكانية فرز، مراجعة وتصفية والرد على تذاكر الطلاب والأعضاء محليا بخصوصية تامة.</p>
            </div>
            
            {isAdminAuthenticated && (
              <button 
                onClick={() => {
                  setIsAdminAuthenticated(false);
                  setSelectedTicket(null);
                }} 
                className="flex items-center gap-2 bg-red-50 text-red-700 text-sm font-bold px-4 py-2 rounded-xl border border-red-200 hover:bg-red-100 transition"
              >
                <LogOut className="w-4 h-4" />
                <span>تسجيل الخروج من الإدارة</span>
              </button>
            )}
          </div>

          {!isAdminAuthenticated ? (
            <div className="max-w-md mx-auto py-16 text-center">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6 text-blue-900">
                <Lock className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-slate-800 mb-2">تسجيل الدخول للنظام الإداري</h3>
              <p className="text-slate-500 text-sm mb-6">يرجى إدخال الرمز السري المصرح لولوج قاعدة الانشغالات.</p>

              <form onSubmit={handleAdminAuthSubmit} className="space-y-4">
                <div className="text-right">
                  <label className="block text-xs font-bold text-slate-600 mb-2">الرمز السري للإدارة</label>
                  <input 
                    type="password" 
                    placeholder="رمز الموظف المعتمد..." 
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    className="w-full border-2 border-slate-200 p-4 rounded-2xl bg-slate-50 text-center font-mono font-bold tracking-widest text-lg focus:border-blue-800 focus:bg-white focus:outline-none transition"
                  />
                </div>
                {backendError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold text-right flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{backendError}</span>
                  </div>
                )}
                <button type="submit" className="w-full py-4 rounded-xl bg-blue-900 hover:bg-blue-950 text-white font-bold transition">
                  تحقق ودخول
                </button>
              </form>
            </div>
          ) : (
            <div className="flex flex-col lg:flex-row gap-8">
              
              {/* Left Section: Advanced Filter and Table list */}
              <div className="w-full lg:w-2/3">
                <div className="bg-slate-50 p-4 rounded-2xl mb-6 grid grid-cols-1 md:grid-cols-4 gap-4 border border-slate-200">
                  
                  {/* Search query input */}
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">بحث نصي مباشر</label>
                    <div className="relative">
                      <input 
                        type="text" 
                        placeholder="ابحث بالاسم أو التذكرة..." 
                        value={adminSearchQuery}
                        onChange={(e) => setAdminSearchQuery(e.target.value)}
                        className="w-full text-xs p-3 pr-8 border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                      />
                      <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                    </div>
                  </div>

                  {/* Filter by Department */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">تصفية حسب الجهة المعنية</label>
                    <select 
                      value={adminDeptFilter}
                      onChange={(e) => setAdminDeptFilter(e.target.value)}
                      className="w-full p-3 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none transition font-bold"
                    >
                      <option value="all">الكل (الأقسام والمكاتب)</option>
                      <option value="math">قسم الرياضيات</option>
                      <option value="chem">قسم الكيمياء</option>
                      <option value="phys">قسم الفيزياء</option>
                      <option value="admin_central">الأمانة العامة</option>
                    </select>
                  </div>

                  {/* Filter by status */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">حالة المعاملة</label>
                    <select 
                      value={adminStatusFilter}
                      onChange={(e) => setAdminStatusFilter(e.target.value)}
                      className="w-full p-3 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none transition font-bold"
                    >
                      <option value="all">كل الحالات المتوفرة</option>
                      <option value="pending">⏳ معلقة / انتظار</option>
                      <option value="in_progress">⚙️ قيد المراجعة</option>
                      <option value="resolved">✨ تم حل الإشكال</option>
                      <option value="closed">🔒 مغلقة نهائياً</option>
                    </select>
                  </div>

                </div>

                {/* Submissions list table */}
                <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-sm overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
                      <tr>
                        <th className="p-4">رقم المعاملة</th>
                        <th className="p-4">المرسل والصفة</th>
                        <th className="p-4">نوع الطلب والجهة</th>
                        <th className="p-4">الحالة الأمنية</th>
                        <th className="p-4 text-center">الإجراء</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredTickets.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-12 text-center text-slate-400 font-bold">
                            لا يوجد أي تذاكر مطابقة لشروط التصفية الحالية
                          </td>
                        </tr>
                      ) : (
                        filteredTickets.map((tc) => (
                          <tr 
                            key={tc.id} 
                            onClick={() => viewTicketFullDetails(tc.id)}
                            className={`hover:bg-slate-50 transition cursor-pointer ${selectedTicket?.id === tc.id ? "bg-blue-50/70" : ""}`}
                          >
                            <td className="p-4 font-mono font-bold text-blue-900">{tc.id}</td>
                            <td className="p-4">
                              <div className="font-bold text-slate-800">{tc.isAnonymous ? "🔒 مجهول الهوية" : tc.userName}</div>
                              <div className="text-[10px] text-slate-400 font-semibold">{tc.category}</div>
                            </td>
                            <td className="p-4">
                              <div className="font-bold text-indigo-900">{tc.requestType}</div>
                              <div className="text-[10px] text-slate-400 font-semibold">{departmentNameMap[tc.department]}</div>
                            </td>
                            <td className="p-4">{getStatusBadge(tc.status)}</td>
                            <td className="p-4 text-center">
                              <button 
                                onClick={(e) => { e.stopPropagation(); viewTicketFullDetails(tc.id); }}
                                className="bg-white hover:bg-slate-100 text-blue-900 border border-slate-200 p-2 rounded-lg font-bold"
                              >
                                معاينة بالتفصيل
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Right Section: Selected Ticket Detail pane */}
              <div className="w-full lg:w-1/3">
                {selectedTicket ? (
                  <div className="border border-slate-200 rounded-3xl p-6 bg-slate-50/50 relative overflow-hidden shadow-sm">
                    <div className="flex items-center justify-between border-b pb-4 mb-4">
                      <h4 className="font-extrabold text-blue-950">تفاصيل المحضر والتحقيق</h4>
                      <button onClick={() => setSelectedTicket(null)} className="text-slate-400 hover:text-slate-600">
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="space-y-4 text-sm">
                      <div className="bg-white p-3 rounded-2xl border border-slate-200 text-center">
                        <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-bold mb-1">رقم المعاملة المرجعي الخارجي</span>
                        <span className="font-mono text-xl font-bold text-yellow-600 bg-yellow-50 px-3 py-1 rounded-lg border border-yellow-100 block tracking-widest">{selectedTicket.id}</span>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-white p-3 rounded-xl border border-slate-100">
                          <span className="text-[10px] text-slate-400 block font-bold mb-1">الجهة المعنية</span>
                          <span className="font-bold text-xs text-slate-800">{departmentNameMap[selectedTicket.department]}</span>
                        </div>
                        <div className="bg-white p-3 rounded-xl border border-slate-100">
                          <span className="text-[10px] text-slate-400 block font-bold mb-1">نوع الانشغال</span>
                          <span className="font-bold text-xs text-slate-800">{selectedTicket.requestType}</span>
                        </div>
                      </div>

                      <div className="bg-white p-4 rounded-2xl border border-slate-200 text-right">
                        <div className="text-slate-500 font-bold text-xs mb-1">بيانات المرسل الشخصية</div>
                        {selectedTicket.isAnonymous ? (
                          <div className="text-xs bg-slate-50 p-2 rounded-lg text-slate-500 font-bold">🔒 هذا الطلب مجهول الهوية بالكامل - الخصوصية محفوظة</div>
                        ) : (
                          <div className="space-y-1 mt-2 text-xs">
                            <div>الاسم: <strong className="text-slate-800">{selectedTicket.userName} {selectedTicket.rank ? `(${selectedTicket.rank})` : ""}</strong></div>
                            <div>البريد: <strong className="text-slate-800">{selectedTicket.userEmail}</strong></div>
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="text-slate-500 font-bold text-xs mb-1">التفاصيل المقدمة</div>
                        <div className="bg-white p-4 rounded-2xl border border-slate-200 text-slate-800 leading-relaxed text-xs max-h-48 overflow-y-auto whitespace-pre-wrap">
                          {selectedTicket.message}
                        </div>
                      </div>

                      {/* Display attachments, with image preview inside backend admin */}
                      {selectedTicket.attachment ? (
                        <div className="bg-white p-4 rounded-2xl border-2 border-dashed border-slate-200">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-bold text-slate-500">المرفق المصاحب للملف:</span>
                          </div>
                          
                          {selectedTicket.attachment.type.startsWith("image/") ? (
                            <div className="relative rounded-lg overflow-hidden border border-slate-200 mb-3 bg-slate-100">
                              <img 
                                src={`data:${selectedTicket.attachment.type};base64,${selectedTicket.attachment.data}`} 
                                alt={selectedTicket.attachment.name} 
                                className="w-full h-auto max-h-48 object-contain mx-auto"
                              />
                            </div>
                          ) : (
                            <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 flex items-center gap-2 mb-2">
                              <FileText className="w-8 h-8 text-indigo-700 shrink-0" />
                              <div className="truncate text-xs">
                                <p className="font-bold text-slate-800 truncate">{selectedTicket.attachment.name}</p>
                                <p className="text-[10px] text-slate-400 font-semibold">{Math.round(selectedTicket.attachment.size/1024)} KB</p>
                              </div>
                            </div>
                          )}

                          <a 
                            href={`data:${selectedTicket.attachment.type};base64,${selectedTicket.attachment.data}`}
                            download={selectedTicket.attachment.name}
                            className="bg-blue-900 text-white w-full py-2 px-3 rounded-xl justify-center text-xs font-bold transition hover:bg-blue-950 flex items-center gap-2"
                          >
                            <Download className="w-4 h-4" />
                            <span>تنزيل المرفق القانوني</span>
                          </a>
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-400 bg-slate-100/70 p-3 rounded-xl text-center">لا يوجد أي مرفقات مصاحبة للطلب</div>
                      )}

                      {/* Internal Action-Based Status Handler */}
                      <div className="bg-white p-4 rounded-2xl border border-slate-200 mt-4 space-y-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-600 mb-2">ملاحظات وقرار الإدارة المباشر</label>
                          <textarea 
                            rows={3} 
                            placeholder="اكتب توجيه أو قرار رسمي هنا..."
                            value={adminNotesText}
                            disabled={selectedTicket.status === "closed"}
                            onChange={(e) => setAdminNotesText(e.target.value)}
                            className="w-full border-2 border-slate-200 p-3 text-xs rounded-xl focus:outline-none focus:border-blue-900 transition bg-slate-50 disabled:bg-slate-100 disabled:text-slate-400"
                          />
                        </div>

                        {selectedTicket.status === "closed" ? (
                          <div className="bg-red-50 text-red-800 p-3 text-xs font-semibold rounded-xl text-center border border-red-200">
                            🔒 التذكرة مغلقة نهائياً لا يمكن إجراء تعديلات إضافية عليها.
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="text-[11px] font-bold text-slate-400">تغيير حالة التذكرة المعالجة:</div>
                            <div className="grid grid-cols-2 gap-2">
                              <button 
                                onClick={() => handleUpdateTicketStatus("in_progress")}
                                disabled={updatingTicketStatus}
                                className="py-2.5 rounded-xl border-2 border-blue-200 text-blue-900 font-bold text-xs hover:bg-blue-50 transition"
                              >
                                {updatingTicketStatus ? "تحديث..." : "⚙️ مراجعة الآن"}
                              </button>
                              <button 
                                onClick={() => handleUpdateTicketStatus("resolved")}
                                disabled={updatingTicketStatus}
                                className="py-2.5 rounded-xl bg-green-600 text-white font-bold text-xs hover:bg-green-700 transition"
                              >
                                ✨ إنهاء وحل المشكل
                              </button>
                            </div>
                            <button 
                              onClick={() => {
                                if (confirm("هل أنت متأكد من رغبتك في إغلاق التذكرة نهائياً؟ هذا الإجراء سيقفل التعديلات.")) {
                                  handleUpdateTicketStatus("closed");
                                }
                              }}
                              disabled={updatingTicketStatus}
                              className="w-full bg-slate-850 text-slate-800 border bg-slate-100 hover:bg-slate-200 py-2.5 rounded-xl text-xs font-bold transition"
                            >
                              🔒 إغلاق نهائي للأرشيف
                            </button>
                          </div>
                        )}
                      </div>

                    </div>
                  </div>
                ) : (
                  <div className="border border-dashed border-slate-300 rounded-3xl py-24 text-center text-slate-400 font-bold bg-slate-50/50 flex flex-col items-center justify-center">
                    <Info className="w-12 h-12 text-slate-300 mb-3" />
                    <span>حدد معاملة من الجدول الموضح لمعاينة تفاصيلها والرد عليها</span>
                  </div>
                )}
              </div>

            </div>
          )}
        </div>
      ) : (
        /* End-User Form Submission Portal */
        <div className="bg-white rounded-[2.5rem] overflow-hidden flex flex-col md:flex-row border border-slate-200 shadow-xl min-h-[750px] animate-slide-up">
          
          {/* Glass Blue sidebar */}
          <div className="bg-gradient-to-b from-blue-900 to-blue-950 md:w-1/3 p-10 md:p-12 text-white flex flex-col justify-between relative overflow-hidden">
            
            {/* Background design accents */}
            <div className="absolute -right-10 -bottom-10 w-44 h-44 bg-blue-800 rounded-full opacity-20 filter blur-xl"></div>
            <div className="absolute -left-10 -top-10 w-44 h-44 bg-blue-700 rounded-full opacity-25 filter blur-xl"></div>

            <div className="relative z-10">
              <div className="bg-white/10 backdrop-blur-md p-5 rounded-3xl mb-8 border border-white/20 text-center">
                <p className="text-xs uppercase tracking-wider opacity-75 mb-2 font-bold font-mono">الجهة الأكاديمية</p>
                <p className="text-sm font-black text-yellow-300 leading-snug">بوابة الانشغالات والطلبات الرسمية للكلية</p>
              </div>

              <h2 className="text-3xl font-black mb-6 leading-tight">بوابتكم المباشرة <br />نحو الأمانة والعمادة</h2>
              <p className="text-blue-100 text-xs leading-relaxed mb-6 opacity-85">
                تتيح لكم هذه المنصة إيصال صوتكم بكل سرية وأمان إلى مكاتب الأقسام وإدارة الكلية المركزية. نقوم بفرز الطلبات وإحالتها إلى الجهات المسؤولة بشكل آمن ومؤتمت.
              </p>

              <div className="space-y-4 mt-8">
                <div className="flex items-center gap-3 bg-white/5 p-3 rounded-2xl border border-white/5">
                  <div className="bg-yellow-400 p-1.5 rounded-lg text-slate-900">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div className="text-[11px] text-blue-100">
                    <p className="font-bold text-white mb-0.5">بروتوكول تشفير الواجهة</p>
                    <p className="opacity-70">يتم إخفاء بيانات البريد وتوليد معرفات المعاملة رقمياً لمنع التتبع</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 bg-white/5 p-3 rounded-2xl border border-white/5">
                  <div className="bg-blue-400 p-1.5 rounded-lg text-white">
                    <FileCheck className="w-4 h-4" />
                  </div>
                  <div className="text-[11px] text-blue-100">
                    <p className="font-bold text-white mb-0.5">متابعة شفافة</p>
                    <p className="opacity-70">يتم تتبع المعاملة عبر الرقم المرجعي دون الحاجة لتسجيل عضوية</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative z-10 pt-8 border-t border-white/10 text-[10px] opacity-75 text-center flex items-center justify-between">
              <span>2026 © جميع الحقوق محفوظة للكلية</span>
              <span className="font-mono bg-white/10 rounded px-2 py-0.5 font-bold">كلية FMSM</span>
            </div>
          </div>

          {/* Core Submission Form container */}
          <div className="md:w-2/3 p-6 md:p-12 text-right">
            
            {/* Roles Buttons Header tab */}
            <div className="flex flex-wrap gap-2.5 mb-8 bg-slate-50 p-2 rounded-2xl border border-slate-200">
              {(["under", "post", "staff", "employee", "other"] as RoleCode[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setRoleCode(tab)}
                  className={`flex-1 py-3 px-4 rounded-xl font-bold text-xs md:text-sm shadow-sm transition-all text-center ${
                    roleCode === tab
                      ? "bg-blue-900 text-white"
                      : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200/50"
                  }`}
                >
                  {tab === "under" && "🎓 طلبة التدرج"}
                  {tab === "post" && "🔬 ما بعد التدرج"}
                  {tab === "staff" && "👨‍🏫 الأساتذة"}
                  {tab === "employee" && "💼 الموظفين"}
                  {tab === "other" && "🌐 زائر الكلية"}
                </button>
              ))}
            </div>

            {successResponse ? (
              <div className="space-y-6 py-12 text-center max-w-lg mx-auto">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto text-green-700 shadow-inner">
                  <CheckCircle2 className="w-10 h-10 animate-bounce" />
                </div>
                <div>
                  <h3 className="text-2xl font-black text-slate-800">تم تسجيل انشغالكم بنجاح!</h3>
                  <p className="text-slate-500 text-sm mt-3">لقد قمنا بتثبيت التذكرة في نظام الكلية الداخلي وتوجيهها للمسؤولين مباشرة.</p>
                </div>

                <div className="bg-yellow-50 border-2 border-dashed border-yellow-300 p-6 rounded-3xl text-center space-y-2">
                  <span className="text-xs text-yellow-800 font-extrabold block">رقم المعاملة المرجعي الخارجي المعتمد لقفل المعطيات</span>
                  <p className="text-3xl font-black text-yellow-600 bg-white font-mono rounded-2xl py-3 border border-yellow-200/70 tracking-widest">{successResponse.ticketId}</p>
                  <p className="text-[11px] text-yellow-800 font-medium">⚠️ الرجاء تصوير أو نسخ هذا الكود لاستخدامه في تتبع نتائج الرد القانوني والعميد لاحقاً.</p>
                </div>

                <div className="flex gap-3 justify-center">
                  <button
                    type="button"
                    onClick={handleResetForm}
                    className="bg-blue-900 hover:bg-blue-950 text-white font-bold py-3.5 px-6 rounded-xl text-sm transition shadow-md"
                  >
                    تقديم انشغال جديد
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCheckTicketIdQuery(successResponse.ticketId);
                      setShowStatusCheckModal(true);
                      handleCheckTicketStatus();
                    }}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-3.5 px-6 rounded-xl text-sm transition"
                  >
                    معاينة حالة التذكرة
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitTicket} onDragOver={handleDragOver} onDrop={handleDrop} className="space-y-6">
                
                {/* Anonymous Mode switch */}
                {roleCode === "staff" || roleCode === "other" ? (
                  <div className="flex items-center gap-3 p-4 bg-amber-50 border border-amber-200 rounded-2xl justify-between">
                    <div className="flex items-center gap-2 text-amber-800 text-xs md:text-sm font-bold">
                      <Lock className="w-5 h-5 text-amber-600 shrink-0" />
                      <span>يتعين على {roleCode === "staff" ? "الأساتذة" : "الزوار"} تقديم الهوية الكاملة لضمان مصداقية وسرعة معالجة الانشغال في مصلحة الكلية المعنية.</span>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 p-4 bg-indigo-50 border border-indigo-200/70 rounded-2xl justify-between">
                    <div className="flex items-center gap-3">
                      <input 
                        type="checkbox" 
                        id="anon_switch" 
                        checked={isAnonymous}
                        onChange={(e) => setIsAnonymous(e.target.checked)}
                        className="w-5 h-5 rounded accent-blue-900 cursor-pointer"
                      />
                      <label htmlFor="anon_switch" className="text-slate-900 font-bold text-xs md:text-sm cursor-pointer select-none">
                        تفعيل وضع "مجهول الهوية" (لن يتم تسجيل اسمك أو بريدك الشخصي)
                      </label>
                    </div>
                    <HelpCircle className="w-5 h-5 text-indigo-500 shrink-0" title="يساعدك هذا لتوفير رسائل سرية لعميد أو أقسام الكلية" />
                  </div>
                )}

                {/* Submiter info section - dynamic loading block */}
                <AnimatePresence mode="wait">
                  {!isAnonymous && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="grid grid-cols-1 md:grid-cols-2 gap-6 overflow-hidden"
                    >
                      <div>
                        <label className="block text-xs font-bold text-slate-800 mb-2">الاسم واللقب الكامل</label>
                        <div className="relative">
                          <input 
                            type="text" 
                            name="User_Name" 
                            list="names-list-autocomplete"
                            required={!isAnonymous}
                            placeholder="ابدأ في كتابة اسمك..." 
                            value={userName}
                            onChange={handleNameSelection}
                            className="w-full text-sm p-4 pr-11 border-2 border-slate-200 rounded-2xl bg-slate-50 focus:border-blue-900 focus:bg-white focus:outline-none transition-all"
                          />
                          <User className="w-5 h-5 text-slate-400 absolute right-4 top-4" />
                        </div>
                        {/* Autocomplete datalist loaded from secure server-side dictionary */}
                        <datalist id="names-list-autocomplete">
                          {roleCode === "staff" ? personnelList.profs.map((p, idx) => (
                            <option key={idx} value={p.name} />
                          )) : roleCode === "employee" ? personnelList.emps.map((p, idx) => (
                            <option key={idx} value={p.name} />
                          )) : null}
                        </datalist>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-800 mb-2">جهة التواصل (البريد الجامعي / الشخصي)</label>
                        <div className="relative">
                          <input 
                            type="email" 
                            name="User_Email" 
                            required={!isAnonymous}
                            placeholder="example@univ-ouargla.dz" 
                            value={userEmail}
                            onChange={(e) => setUserEmail(e.target.value)}
                            className="w-full text-sm p-4 pr-11 border-2 border-slate-200 rounded-2xl bg-slate-50 focus:border-blue-900 focus:bg-white focus:outline-none transition-all"
                          />
                          <Mail className="w-5 h-5 text-slate-400 absolute right-4 top-4" />
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Rank and details dynamically retrieved on database lookups */}
                {!isAnonymous && rank && (
                  <motion.div 
                    initial={{ opacity: 0 }} 
                    animate={{ opacity: 1 }} 
                    className="p-4 bg-slate-100 rounded-xl border border-slate-200 text-xs text-slate-700 font-bold flex items-center justify-between"
                  >
                    <span>الرتبة والمنصب الوظيفي المعتمد:</span>
                    <span className="bg-blue-100 text-blue-900 px-3 py-1 rounded-lg font-extrabold">{rank}</span>
                  </motion.div>
                )}

                {/* Department choosing logic and request classification */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-2">نوع ومقصد الانشغال</label>
                    <select 
                      value={requestType} 
                      onChange={(e) => setRequestType(e.target.value as RequestType)}
                      className="w-full text-sm p-4 border-2 border-slate-200 rounded-2xl font-bold bg-slate-50 focus:border-blue-900 focus:bg-white focus:outline-none transition-all"
                    >
                      <option value="استفسار">❓ تقديم استفسار بيداغوجي عام</option>
                      <option value="طعن رسمي">📑 تقديم طعن أكاديمي رسمي</option>
                      <option value="شكوى">⚠️ تقديم عريضة شكوى إدارية</option>
                      <option value="اقتراح">💡 تقديم اقتراح / مشروع فكرة</option>
                      <option value="تقرير إداري">📋 رفع تقرير إداري دوري</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-2">القسم المعني أو المصلحة</label>
                    <select 
                      value={department} 
                      onChange={(e) => setDepartment(e.target.value as DepartmentCode)}
                      className="w-full text-sm p-4 border-2 border-slate-200 rounded-2xl font-bold bg-slate-50 focus:border-blue-900 focus:bg-white focus:outline-none transition-all animate-none"
                    >
                      <option value="math">📐 قسم الرياضيات</option>
                      <option value="chem">🧪 قسم الكيمياء</option>
                      <option value="phys">🪐 قسم الفيزياء</option>
                      <option value="admin_central">💼 الإدارة العامة (مكتب الأمين العام)</option>
                      <option value="deanStudy">🏫 نيابة العمادة المكلّفة بالتدرج البيداغوجي</option>
                      <option value="deanPost">🔬 نيابة العمادة لما بعد التدرج والبحث العلمي</option>
                      <option value="deanMain">🏛️ مكتب عميد الكلية المركزي</option>
                    </select>
                  </div>
                </div>

                {/* Long Textarea Messages */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-2">تفاصيل وحجج المكتوب</label>
                  <textarea 
                    rows={5} 
                    required 
                    placeholder="يرجى صياغة موضوع الانشغال بوضوح ودقة لضمان سرعة الرد..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full text-sm p-4 border-2 border-slate-200 rounded-2xl bg-slate-50 focus:border-blue-900 focus:bg-white focus:outline-none transition-all resize-none"
                  />
                </div>

                {/* File Upload interactive Zone */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-2">المرفقات والملفات التبوتيّة والطعون الدّاعمة (الحد الأقصى: 5MB)</label>
                  
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-slate-350 cursor-pointer rounded-2xl p-6 bg-slate-50 text-center hover:bg-slate-100 hover:border-slate-400 transition"
                  >
                    <input 
                      type="file" 
                      ref={fileInputRef}
                      onChange={handleFileChange}
                      className="hidden" 
                      accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                    />
                    
                    {attachment ? (
                      <div className="flex items-center justify-between bg-white p-3.5 rounded-xl border border-slate-200">
                        <div className="flex items-center gap-3">
                          <Paperclip className="w-8 h-8 text-indigo-700 shrink-0" />
                          <div className="text-right">
                            <p className="font-bold text-xs text-slate-800 truncate max-w-xs">{attachment.name}</p>
                            <p className="text-[10px] text-slate-400">{Math.round(attachment.size / 1024)} KB</p>
                          </div>
                        </div>
                        <button 
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setAttachment(null);
                          }}
                          className="bg-red-50 text-red-650 hover:bg-red-100 p-2 rounded-lg text-xs font-black transition-all"
                        >
                          إزالة الملف
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <UploadIcon />
                        <p className="font-bold text-slate-700 text-xs">اسحب وأفلت الملفات القانونية الداعمة هنا، أو انقر للتصفح</p>
                        <p className="text-[10px] text-slate-400">تنسيقات الملفات المرجعية المدعومة: PDF أو مستندات Word أو صور للمستندات والشهادات الطبية للملف</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Error handling displaying */}
                {backendError && (
                  <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold text-right flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 shrink-0" />
                    <span>{backendError}</span>
                  </div>
                )}

                {/* Rate Limiting Active Warning */}
                {cooldownRemaining > 0 && (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold text-right flex items-center justify-between gap-3 shadow-sm">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-amber-600 shrink-0" />
                      <span>محدد معدل الطلبات نشط لتفادي التكرار وسوء الاستخدام، يرجى الانتظار حتى انتهاء العد التنازلي لإعادة تفعيل زر الإرسال.</span>
                    </div>
                    <span className="bg-amber-200 text-amber-950 px-3 py-1 rounded-lg text-sm font-black tracking-wider shrink-0">
                      {cooldownRemaining} ثانية
                    </span>
                  </div>
                )}

                {/* Submit Triggering */}
                <button 
                  type="submit" 
                  disabled={submitting || cooldownRemaining > 0}
                  className="w-full bg-gradient-to-r from-blue-900 to-blue-850 hover:from-blue-950 hover:to-blue-900 hover:scale-[1.01] text-white font-black py-5 rounded-2xl text-lg shadow-lg transition-all flex items-center justify-center gap-3 active:scale-95 disabled:opacity-75 disabled:pointer-events-none"
                >
                  {submitting ? (
                    <>
                      <RefreshCw className="w-5 h-5 animate-spin" />
                      <span>جاري معالجة المعطيات وإرسال التذكرة...</span>
                    </>
                  ) : cooldownRemaining > 0 ? (
                    <>
                      <Lock className="w-5 h-5" />
                      <span>زر الإرسال مقيد مؤقتاً ({cooldownRemaining}ث)</span>
                    </>
                  ) : (
                    <>
                      <FileCheck className="w-5 h-5" />
                      <span>تأكيد وإرسال الانشغال للمصلحة المعنية</span>
                    </>
                  )}
                </button>

              </form>
            )}

            {/* General FAQs on the portal */}
            <div className="mt-12 pt-6 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-slate-50 rounded-2xl text-xs space-y-1">
                <span className="font-bold text-slate-800 block">💡 كيف أتأكد من سرية شكواي؟</span>
                <span className="text-slate-500 leading-relaxed block">عند استخدامك وضع "مجهول الهوية"، يتم عزل كافة المعلومات الشخصية، ويتم توليد التذكرة بالكامل من الخادم بعيداً عن ملفات تعريف المتصفح.</span>
              </div>
              <div className="p-4 bg-slate-50 rounded-2xl text-xs space-y-1">
                <span className="font-bold text-slate-800 block">⏱️ كم يستغرق الرد على المعاملات؟</span>
                <span className="text-slate-500 leading-relaxed block">يتم فحص الطلبات وتوجيهها ومراجعتها من قبل المدير والأقسام المختصة خلال 48 ساعة كحد أقصى، وسيظهر الرد عند مراجعة حالة التذكرة الرقمية.</span>
              </div>
            </div>

          </div>

        </div>
      )}

      {/* Ticket status check modal window overlay */}
      {showStatusCheckModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-[2rem] w-full max-w-xl p-6 md:p-8 shadow-2xl border border-slate-205/50 relative overflow-hidden animate-slide-up text-right">
            
            <div className="flex items-center justify-between border-b pb-4 mb-5">
              <h3 className="font-extrabold text-slate-950 text-lg flex items-center gap-2">
                <Search className="w-5 h-5 text-blue-900" />
                <span>تتبع حالة المعاملة وحل الإشكالات</span>
              </h3>
              <button 
                onClick={() => {
                  setShowStatusCheckModal(false);
                  setCheckedTicketResult(null);
                }} 
                className="text-slate-400 hover:text-slate-600 rounded-lg p-1 hover:bg-slate-50 transition"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4">
              <p className="text-slate-500 text-xs">أدخل الرقم المرجعي الخارجي للتذكرة (مثال: STU-26-XXXX) الذي تم توليده عند الإرسال:</p>
              
              <div className="flex gap-2">
                <input 
                  type="text" 
                  placeholder="رقم المعاملة المعتمد (مثال: STU-26-9051)..." 
                  value={checkTicketIdQuery}
                  onChange={(e) => setCheckTicketIdQuery(e.target.value)}
                  className="flex-1 border-2 border-slate-200 p-4 rounded-xl text-center font-mono font-bold tracking-widest text-slate-800 bg-slate-50 focus:border-blue-900 focus:bg-white focus:outline-none transition"
                />
                <button 
                  onClick={handleCheckTicketStatus}
                  disabled={checkingTicketLocal}
                  className="bg-blue-900 text-white hover:bg-blue-950 font-bold px-6 rounded-xl text-xs transition"
                >
                  {checkingTicketLocal ? "جاري البحث..." : "تتبع الآن"}
                </button>
              </div>

              {checkedTicketResult && (
                <div className="bg-slate-50 border border-slate-200 p-5 rounded-2xl space-y-4 animate-slide-up mt-4">
                  <div className="flex justify-between items-center border-b pb-3 border-slate-205/50">
                    <span className="text-xs font-bold text-slate-500">حالة الطلب الحالية:</span>
                    {getStatusBadge(checkedTicketResult.status)}
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-slate-450 block font-semibold mb-0.5">الجهة المعنية:</span>
                      <strong className="text-slate-800 block">{departmentNameMap[checkedTicketResult.department]}</strong>
                    </div>
                    <div>
                      <span className="text-slate-450 block font-semibold mb-0.5">نوع الطلب:</span>
                      <strong className="text-slate-800 block">{checkedTicketResult.requestType}</strong>
                    </div>
                  </div>

                  <div className="border-t pt-3 space-y-2">
                    <span className="text-xs font-bold text-slate-600 block">الرد والملاحظات الإدارية المباشرة:</span>
                    {checkedTicketResult.adminNotes ? (
                      <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-xl text-slate-800 text-xs leading-relaxed font-semibold">
                        {checkedTicketResult.adminNotes}
                      </div>
                    ) : (
                      <div className="bg-slate-100 p-3 rounded-xl text-slate-400 text-center text-[11px]">
                        ⏳ لم تقم الإدارة بصياغة رد رسمي بعد. تذاكر الاستفسارات والمطالب قيد المراجعة والدراسة المستمرة.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

          </div>
        </div>
      )}

    </div>
  );
}

// Simple Helper graphic icon representation
function UploadIcon() {
  return (
    <svg className="w-12 h-12 text-slate-400 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path>
    </svg>
  );
}
