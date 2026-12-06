export interface RazorpayWebOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: { color?: string };
  handler: (response: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
}

type RazorpayConstructor = new (opts: RazorpayWebOptions) => RazorpayInstance;

export function loadRazorpayCheckoutScript(): Promise<RazorpayConstructor> {
  const win = globalThis as unknown as {
    document?: {
      querySelector: (s: string) => unknown;
      createElement: (tag: string) => {
        src: string;
        async: boolean;
        onload: (() => void) | null;
        onerror: (() => void) | null;
      };
      body: { appendChild: (el: unknown) => void };
    };
    Razorpay?: RazorpayConstructor;
  };

  if (win.Razorpay) {
    return Promise.resolve(win.Razorpay);
  }

  return new Promise((resolve, reject) => {
    if (!win.document) {
      reject(new Error('Browser document is unavailable.'));
      return;
    }

    const existing = win.document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      const check = setInterval(() => {
        if (win.Razorpay) {
          clearInterval(check);
          resolve(win.Razorpay);
        }
      }, 100);
      setTimeout(() => {
        clearInterval(check);
        if (win.Razorpay) resolve(win.Razorpay);
        else reject(new Error('Timed out loading Razorpay Checkout script.'));
      }, 8000);
      return;
    }

    const script = win.document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => {
      if (win.Razorpay) {
        resolve(win.Razorpay);
      } else {
        reject(new Error('Razorpay Checkout SDK did not initialize.'));
      }
    };
    script.onerror = () => reject(new Error('Failed to load Razorpay Checkout script. Check your network.'));
    win.document.body.appendChild(script);
  });
}
