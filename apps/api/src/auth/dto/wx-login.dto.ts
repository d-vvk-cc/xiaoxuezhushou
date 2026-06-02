import { IsOptional, IsString, Length } from 'class-validator';

export class WxLoginDto {
  /** wx.login() 返回的临时 code，5 分钟内有效 */
  @IsString()
  @Length(1, 512)
  code!: string;

  /** wx.getUserProfile 带回的昵称/头像，可选；后续 PP-入驻页 可以再更新 */
  @IsOptional()
  @IsString()
  @Length(0, 64)
  nickname?: string;

  @IsOptional()
  @IsString()
  @Length(0, 512)
  avatarUrl?: string;
}
