import { IsString, Length, Matches } from 'class-validator';

export class ComprarWebDto {
  @IsString()
  eventId!: string;

  @IsString()
  @Length(16, 16)
  @Matches(/^\d{16}$/)
  cardNumber!: string;
}
