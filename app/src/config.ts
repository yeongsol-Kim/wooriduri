// 서버 주소. 휴대폰(Expo Go)에서 맥의 로컬 서버를 쓸 때는 app/.env.local에 맥의 IP를 적는다.
// 예: EXPO_PUBLIC_API_URL=http://192.168.0.10:8080
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8080';
