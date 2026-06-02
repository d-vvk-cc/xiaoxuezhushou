import { Matches } from 'class-validator';

export class SendSmsCodeDto {
  /** 中国大陆手机号，11 位，1[3-9] 开头 */
  @Matches(/^1[3-9]\d{9}$/, { message: 'phone must be a valid CN mobile number' })
  phone!: string;
}
