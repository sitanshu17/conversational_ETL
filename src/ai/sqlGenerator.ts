import OpenAI from 'openai';
import { AppError, ErrorCodes } from '../utils/errors';

export interface GenerateSQLInput {
  schema: string;
  tableName: string;
  question: string;
}

// Generate SQL from natural language question using OpenAI
export const generateSQL = async (input: GenerateSQLInput): Promise<string> => {
  const { schema, tableName, question } = input;

  // Check API key at runtime (when function is called)
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new AppError(
      'Missing OpenAI API key. Set OPENAI_API_KEY environment variable.',
      ErrorCodes.INTERNAL_ERROR,
    );
  }

  const client = new OpenAI({
    apiKey,
  });

  // Build the prompt
  const prompt = `You are an expert data analyst who writes PostgreSQL queries.

Given the following table:

Table name: ${tableName}

Schema:
${schema}

User question:
${question}

Rules:
* Only generate SELECT query
* No INSERT, UPDATE, DELETE, DROP, ALTER
* Use only given columns
* Use aggregation when needed
* Use GROUP BY when needed
* Use ORDER BY + LIMIT for top queries
* Return only SQL
* No explanation
* No markdown`;

  try {
    // Call OpenAI API
    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0, // Deterministic output
      max_tokens: 500,
    });

    // Extract SQL from response
    let sql = response.choices[0]?.message?.content || '';

    if (!sql) {
      throw new AppError(
        'OpenAI returned empty response',
        ErrorCodes.INTERNAL_ERROR,
      );
    }

    // Clean up the response
    // Remove markdown code blocks if present
    sql = sql
      .replace(/^```sql\n?/i, '') // Remove opening markdown
      .replace(/\n?```$/i, '') // Remove closing markdown
      .trim();

    // Validate that it's a SELECT query
    if (!sql.toUpperCase().startsWith('SELECT')) {
      throw new AppError(
        'Generated query is not a SELECT statement',
        ErrorCodes.INVALID_INPUT,
      );
    }

    return sql;
  } catch (error) {
    // Handle OpenAI API errors
    if (error instanceof OpenAI.APIError) {
      throw new AppError(
        `OpenAI API error: ${error.message}`,
        ErrorCodes.INTERNAL_ERROR,
      );
    }

    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError(
      `Failed to generate SQL: ${error instanceof Error ? error.message : 'Unknown error'}`,
      ErrorCodes.INTERNAL_ERROR,
    );
  }
};

export default { generateSQL };
