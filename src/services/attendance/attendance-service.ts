import type {
  AttendanceDashboardResponse,
  BulkAttendanceBody,
  BulkAttendanceResponse,
  CreateGuestBody,
  GuestBody,
  GuestPlayer,
  MarkAttendanceBody,
  MarkAttendanceResponse,
  MessageResponse,
} from '@/types';

import { apiClient, API_ENDPOINTS } from '../api';

export interface GuestMutationResponse {
  message: string;
  guest: GuestPlayer;
}

export const attendanceService = {
  getDashboard: (sessionId: string) =>
    apiClient.get<AttendanceDashboardResponse>(API_ENDPOINTS.attendance.dashboard(sessionId)),

  markAttendance: (sessionId: string, body: MarkAttendanceBody) =>
    apiClient.post<MarkAttendanceResponse>(API_ENDPOINTS.attendance.mark(sessionId), body),

  bulkAttendance: (sessionId: string, body: BulkAttendanceBody) =>
    apiClient.post<BulkAttendanceResponse>(API_ENDPOINTS.attendance.bulk(sessionId), body),

  addGuest: (sessionId: string, body: CreateGuestBody) =>
    apiClient.post<GuestMutationResponse>(API_ENDPOINTS.attendance.addGuest(sessionId), body),

  updateGuest: (sessionId: string, guestId: string, body: GuestBody) =>
    apiClient.put<GuestMutationResponse>(
      API_ENDPOINTS.attendance.updateGuest(sessionId, guestId),
      body,
    ),

  removeGuest: (sessionId: string, guestId: string) =>
    apiClient.delete<MessageResponse>(API_ENDPOINTS.attendance.removeGuest(sessionId, guestId)),
};
