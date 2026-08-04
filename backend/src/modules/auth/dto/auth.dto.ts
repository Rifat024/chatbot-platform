import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: 'jane@example.com' })
  email: string;

  @ApiProperty({ example: 'S3curePass!', minLength: 6 })
  password: string;

  @ApiProperty({ example: 'Jane Doe', required: false })
  name?: string;
}

export class LoginDto {
  @ApiProperty({ example: 'jane@example.com' })
  email: string;

  @ApiProperty({ example: 'S3curePass!' })
  password: string;
}
