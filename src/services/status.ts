import { newApiRequest } from '../lib/newApiClient';
import type {
  NewApiServerConfig,
  NewApiStatus,
  NewApiUser,
} from '../types/newapi';
export const getStatus = (s: NewApiServerConfig) =>
  newApiRequest<NewApiStatus>(s, '/api/status', { skipAuth: true });
export async function verifySite(s: NewApiServerConfig) {
  const status = await getStatus(s);
  let user: NewApiUser;
  try {
    user = await newApiRequest<NewApiUser>(s, '/api/user/self');
  } catch (e) {
    throw Error(
      `管理员校验失败，请检查 User ID 和 Token：${(e as Error).message}`,
    );
  }
  if (
    user?.id !== s.userId ||
    typeof user.role !== 'number' ||
    !(user.role >= 10)
  )
    throw Error('用户 ID 不匹配或无管理员权限（要求 role ≥ 10）');
  return { status, user };
}
