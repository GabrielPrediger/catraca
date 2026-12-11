import { IsString, MinLength } from 'class-validator';

export class CheckinDto {
  @IsString()
  @MinLength(1)
  code!: string;
}
