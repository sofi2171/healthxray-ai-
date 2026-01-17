exports.handler = async (event, context) => {
  // Only allow GET and POST requests
  if (event.httpMethod !== 'POST' && event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS'
      },
      body: JSON.stringify({ error: 'Method not allowed' })
    };
  }

  // Handle preflight requests
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS'
      },
      body: ''
    };
  }

  // Check for basic authentication or origin validation
  const origin = event.headers.origin || event.headers.referer;
  const allowedOrigins = [
    'https://healthxray.netlify.app',
    'https://healthxray.online',
    'http://localhost:3000',
    'http://127.0.0.1:5500',
    'http://localhost:8080'
  ];

  // For production, be more strict with origins
  const isProduction = process.env.NODE_ENV === 'production';
  if (isProduction && origin && !allowedOrigins.some(allowed => origin.includes(allowed))) {
    return {
      statusCode: 403,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type'
      },
      body: JSON.stringify({ error: 'Forbidden' })
    };
  }

  // یہاں تبدیلی کریں - GROQ_API_KEY استعمال کریں
  const apiKey = process.env.GROQ_API_KEY || process.env.gemin_key || process.env.GOOGLE_AI_API_KEY;
  
  // Check if API key exists
  if (!apiKey) {
    return {
      statusCode: 500,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type'
      },
      body: JSON.stringify({ 
        error: 'API key not configured',
        message: 'Please set GROQ_API_KEY environment variable in Netlify',
        available_variables: {
          GROQ_API_KEY: !!process.env.GROQ_API_KEY,
          gemin_key: !!process.env.gemin_key,
          GOOGLE_AI_API_KEY: !!process.env.GOOGLE_AI_API_KEY
        }
      })
    };
  }

  // Determine which provider we're using
  let provider = 'Unknown';
  if (process.env.GROQ_API_KEY) {
    provider = 'Groq';
  } else if (process.env.gemin_key) {
    provider = 'Google Gemini';
  } else if (process.env.GOOGLE_AI_API_KEY) {
    provider = 'Google AI';
  }

  return {
    statusCode: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'POST, GET',
      'Cache-Control': 'no-store, max-age=0'
    },
    body: JSON.stringify({
      apiKey: apiKey,
      provider: provider,
      message: 'API key retrieved successfully',
      timestamp: new Date().toISOString()
    })
  };
};