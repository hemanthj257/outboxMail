export default function Login() {
  return (
    <div className="h-screen flex items-center justify-center">
      <a
        href="/auth/login"
        className="px-4 py-2 bg-black text-white rounded shadow hover:bg-neutral-800"
      >
        Login with Google
      </a>
    </div>
  );
}