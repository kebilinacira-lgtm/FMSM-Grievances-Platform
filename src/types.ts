/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type RoleCode = 'under' | 'post' | 'staff' | 'employee' | 'other';

export type RequestType = 'شكوى' | 'اقتراح' | 'استفسار' | 'طعن رسمي' | 'تقرير إداري';

export type DepartmentCode = 'math' | 'chem' | 'phys' | 'admin_central' | 'deanStudy' | 'deanPost' | 'deanMain' | 'adminGS';

export interface Ticket {
  id: string;
  category: string; // Dynamic role string in Arabic, e.g. "طالب تدرج"
  roleCode: RoleCode;
  userName: string;
  userEmail: string;
  rank?: string;
  requestType: RequestType;
  department: DepartmentCode;
  message: string;
  isAnonymous: boolean;
  createdAt: string;
  status: 'pending' | 'in_progress' | 'resolved' | 'closed';
  attachment?: {
    name: string;
    type: string;
    size: number;
    data: string; // Base64 string
  };
  adminNotes?: string;
}

export interface Personnel {
  name: string;
  rank: string;
  email?: string;
}

export interface BackendConfig {
  departments: Record<DepartmentCode, string>;
  routingEmails: Record<DepartmentCode, string>;
  profs: Personnel[];
  emps: Personnel[];
}
