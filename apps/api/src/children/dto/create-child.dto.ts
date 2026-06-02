import {
  IsEnum,
  IsISO8601,
  IsInt,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';

export enum ChildGender {
  MALE = 'male',
  FEMALE = 'female',
  OTHER = 'other',
}

export class CreateChildDto {
  @IsString()
  @Length(1, 16)
  nickname!: string;

  @IsEnum(ChildGender)
  gender!: ChildGender;

  /** 年级：1~6（对应小学 1~6 年级） */
  @IsInt()
  @Min(1)
  @Max(6)
  grade!: number;

  /** 生日，ISO 8601 date 字符串，如 "2017-05-20" */
  @IsISO8601()
  birthday!: string;
}
