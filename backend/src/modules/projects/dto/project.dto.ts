import { ApiProperty } from '@nestjs/swagger';

export class CreateProjectDto {
  @ApiProperty({ example: 'Support Bot' })
  name: string;

  @ApiProperty({ example: 'Answers customer questions', required: false })
  description?: string;

  @ApiProperty({ example: 'You are a friendly support agent.', required: false })
  systemPrompt?: string;

  @ApiProperty({ type: [String], required: false })
  prompts?: string[];

  @ApiProperty({ example: 'meta-llama/llama-3.3-70b-instruct:free', required: false })
  model?: string;
}

export class UpdateProjectDto {
  @ApiProperty({ required: false })
  name?: string;

  @ApiProperty({ required: false })
  description?: string;

  @ApiProperty({ required: false })
  systemPrompt?: string;

  @ApiProperty({ type: [String], required: false })
  prompts?: string[];

  @ApiProperty({ required: false })
  model?: string;
}
