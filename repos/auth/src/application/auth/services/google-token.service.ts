import { BadRequestException, Injectable } from "@nestjs/common";

export type GoogleProfile = {
  email: string;
  name: string;
  image: string | null;
  googleSub: string | null;
};

@Injectable()
export class GoogleTokenService {
  async profileFromAccessToken(accessToken: string): Promise<GoogleProfile> {
    const token = accessToken.trim();
    if (!token) {
      throw new BadRequestException("accessToken is required");
    }

    const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) {
      throw new BadRequestException("Invalid Google access token");
    }

    const data = (await res.json()) as {
      email?: string;
      name?: string;
      picture?: string;
      sub?: string;
    };

    if (!data.email || !data.name) {
      throw new BadRequestException("Google profile incomplete");
    }

    return {
      email: data.email.toLowerCase().trim(),
      name: data.name.trim(),
      image: data.picture ?? null,
      googleSub: data.sub ?? null,
    };
  }
}
