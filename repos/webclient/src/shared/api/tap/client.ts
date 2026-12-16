import axios from "axios";
import { env } from "@/shared/config/env";

export const tapApiClient = axios.create({
  baseURL: env.tapApiUrl,
  headers: {
    "Content-Type": "application/json",
  },
});

export function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` };
}
