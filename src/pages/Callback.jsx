import { useEffect } from 'react';
import { exchangeCodeForToken } from '@/lib/spotify';

export default function Callback() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    if (code) {
      exchangeCodeForToken(code).then(() => {
        window.location.href = '/';
      });
    }
  }, []);

  return (
    <div className="fixed inset-0 bg-black flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}