import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import { User, UserDocument } from '../../models/user.model';
import { ok, fail, ServiceResult } from '../../commons/http-helpers/api-response';
import { AppConfig } from '../../utils/environment/app-config';
import { RegisterDto, LoginDto } from './dto/auth.dto';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  private issueToken(user: UserDocument): string {
    return jwt.sign(
      { sub: user._id.toString(), email: user.email },
      AppConfig.SECRET_KEY_ACCESS_TOKEN,
      { expiresIn: AppConfig.ACCESS_TOKEN_TTL as any },
    );
  }

  private publicUser(user: UserDocument) {
    return { id: user._id.toString(), email: user.email, name: user.name };
  }

  async register(dto: RegisterDto): Promise<ServiceResult> {
    const email = (dto.email || '').toLowerCase().trim();
    const password = dto.password || '';

    if (!EMAIL_RE.test(email)) return fail('INVALID_EMAIL', 400);
    if (password.length < 6) return fail('WEAK_PASSWORD', 400);

    const existing = await this.userModel.findOne({ email }).lean();
    if (existing) return fail('EMAIL_TAKEN', 409);

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await this.userModel.create({
      email,
      passwordHash,
      name: (dto.name || '').trim(),
    });

    return ok(
      { token: this.issueToken(user), user: this.publicUser(user) },
      201,
    );
  }

  async login(dto: LoginDto): Promise<ServiceResult> {
    const email = (dto.email || '').toLowerCase().trim();
    const password = dto.password || '';

    if (!email || !password) return fail('INVALID_CREDENTIALS', 401);

    const user = await this.userModel.findOne({ email });
    if (!user) return fail('INVALID_CREDENTIALS', 401);

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) return fail('INVALID_CREDENTIALS', 401);

    return ok({ token: this.issueToken(user), user: this.publicUser(user) });
  }

  async me(userId: string): Promise<ServiceResult> {
    const user = await this.userModel.findById(userId);
    if (!user) return fail('USER_NOT_FOUND', 404);
    return ok({ user: this.publicUser(user) });
  }
}
