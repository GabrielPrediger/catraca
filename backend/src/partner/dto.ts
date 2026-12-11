import { IsEmail, IsString, Length, Matches } from 'class-validator';

export class PartnerPurchaseDto {
  @IsEmail()
  buyerEmail!: string;

  @IsString()
  @Length(16, 16)
  @Matches(/^\d{16}$/)
  cardNumber!: string;
}
