import AuthPageShell from "../_components/auth-page-shell";
import RegisterForm from "./_components/RegisterForm";
import RegisterHero from "./_components/RegisterHero";

interface RegisterPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function RegisterPage({ params, searchParams }: RegisterPageProps) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);

  return (
    <AuthPageShell locale={locale} query={query} page="register" intro={<RegisterHero />}>
      <RegisterForm />
    </AuthPageShell>
  );
}
