import type {
  ChangePasswordBody,
  MembershipRequestsCountResponse,
  MembershipRequestsResponse,
  MembersListResponse,
  MessageResponse,
  ReviewMembershipBody,
  UpdateGoalkeeperBody,
  UpdateProfileBody,
  UpdateProfileResponse,
  UpdateTierBody,
  UpdateTierResponse,
  UploadAvatarBody,
  UploadQRCodeBody,
  UserMember,
  UserQRCodeResponse,
} from '@/types';

import { apiClient, API_ENDPOINTS } from '../api';

export interface UpdateGoalkeeperResponse {
  message: string;
  user: Pick<UserMember, 'id' | 'username' | 'displayName' | 'role' | 'tier' | 'isGoalkeeper'>;
}

export interface UploadAvatarResponse {
  message: string;
  avatar: string | null;
}

export const userService = {
  getMembers: () =>
    apiClient.get<MembersListResponse>(API_ENDPOINTS.users.members),

  getMembershipRequests: () =>
    apiClient.get<MembershipRequestsResponse>(API_ENDPOINTS.users.membershipRequests),

  getMembershipRequestsCount: () =>
    apiClient.get<MembershipRequestsCountResponse>(API_ENDPOINTS.users.membershipRequestsCount),

  reviewMembershipRequest: (userId: string, body: ReviewMembershipBody) =>
    apiClient.put<MessageResponse>(API_ENDPOINTS.users.reviewMembershipRequest(userId), body),

  updateTier: (userId: string, body: UpdateTierBody) =>
    apiClient.put<UpdateTierResponse>(API_ENDPOINTS.users.updateTier(userId), body),

  updateGoalkeeper: (userId: string, body: UpdateGoalkeeperBody) =>
    apiClient.put<UpdateGoalkeeperResponse>(API_ENDPOINTS.users.updateGoalkeeper(userId), body),

  removeMember: (userId: string) =>
    apiClient.delete<MessageResponse>(API_ENDPOINTS.users.removeMember(userId)),

  updateProfile: (body: UpdateProfileBody) =>
    apiClient.put<UpdateProfileResponse>(API_ENDPOINTS.users.profile, body),

  changePassword: (body: ChangePasswordBody) =>
    apiClient.put<MessageResponse>(API_ENDPOINTS.users.changePassword, body),

  uploadAvatar: (body: UploadAvatarBody) =>
    apiClient.put<UploadAvatarResponse>(API_ENDPOINTS.users.avatar, body),

  deleteAvatar: () =>
    apiClient.delete<MessageResponse>(API_ENDPOINTS.users.avatar),

  uploadQrCode: (body: UploadQRCodeBody) =>
    apiClient.put<MessageResponse>(API_ENDPOINTS.users.qrCode, body),

  deleteQrCode: () =>
    apiClient.delete<MessageResponse>(API_ENDPOINTS.users.qrCode),

  getQrCode: (userId: string) =>
    apiClient.get<UserQRCodeResponse>(API_ENDPOINTS.users.userQrCode(userId)),
};
