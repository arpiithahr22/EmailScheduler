import { GoogleLogin } from "@react-oauth/google";

interface LoginProps {
  onLogin: (token: string) => void;
}

function Login({ onLogin }: LoginProps) {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-xl border border-gray-100 p-10 w-full max-w-md text-center">
        <h1 className="text-3xl font-bold tracking-tight text-indigo-700">
          ReachInbox<span className="text-indigo-400">.</span>
        </h1>
        <p className="text-gray-500 mt-2 mb-8">
          Sign in to schedule and track your email campaigns.
        </p>

        <div className="flex justify-center">
          <GoogleLogin
            onSuccess={(response) => {
              if (response.credential) onLogin(response.credential);
            }}
            onError={() => alert("Google sign-in failed. Please try again.")}
          />
        </div>
      </div>
    </div>
  );
}

export default Login;
