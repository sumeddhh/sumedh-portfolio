import { createHash, timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

interface NetlifyEvent {
  httpMethod?: string;
  headers?: Record<string, string>;
  body?: string | null;
}

const digest = (text: string) => createHash('sha256').update(text).digest();

// Hashing first gives equal lengths, which timingSafeEqual needs.
const isPassword = (given: string, expected: string) => timingSafeEqual(digest(given), digest(expected));

export const handler = async (event: NetlifyEvent) => {
  // Only allow POST requests
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Method not allowed' })
    };
  }

  const expected = process.env.BLOG_ADMIN_PASSWORD;
  if (!expected) {
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'BLOG_ADMIN_PASSWORD is not set on the server' })
    };
  }

  if (!isPassword(event.headers?.['x-dev-password'] ?? '', expected)) {
    return {
      statusCode: 403,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Wrong password' })
    };
  }

  try {
    const payload = event.body ? JSON.parse(event.body) : {};
    const { action, id, blogData } = payload;

    // Sign-in only needs to know the password was right.
    if (action === 'verify') {
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: [] })
      };
    }

    const supabaseUrl = process.env.VITE_SUPABASE_URL;
    // Use SUPABASE_SERVICE_ROLE_KEY to bypass RLS securely on the server
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !supabaseServiceKey) {
      return {
        statusCode: 500,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'Missing Supabase server-side configuration' })
      };
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        persistSession: false
      }
    });

    if (action === 'insert') {
      const { data, error } = await supabase
        .from('blogs')
        .insert([blogData])
        .select();

      if (error) throw error;
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data })
      };
    } 
    
    if (action === 'update') {
      if (!id) {
        return {
          statusCode: 400,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ error: 'Missing blog ID for update' })
        };
      }
      const { data, error } = await supabase
        .from('blogs')
        .update(blogData)
        .eq('id', id)
        .select();

      if (error) throw error;
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data })
      };
    } 
    
    if (action === 'delete') {
      if (!id) {
        return {
          statusCode: 400,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ error: 'Missing blog ID for delete' })
        };
      }
      const { data, error } = await supabase
        .from('blogs')
        .delete()
        .eq('id', id)
        .select();

      if (error) throw error;
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data })
      };
    }

    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Invalid action' })
    };

  } catch (error) {
    console.error('Blog admin error:', error);
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: error instanceof Error ? error.message : 'Internal Server Error' })
    };
  }
};
