import { Matches } from 'class-validator';

export class BindPhoneDto {
  @Matches(/^1[3-9]\d{9}$/, { message: 'phone must be a valid CN mobile number' })
  phone!: string;

  @Matches(/^\d{6}$/, { message: 'code must be 6 digits' })
  code!: string;
}
