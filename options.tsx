import { useState, type FormEvent } from "react"
import "~style.css"
import type { Account } from "~shared/api"
import { useAccount } from "~hooks/useAccount"
import {
  deleteAccount,
  openBilling,
  refreshAccount,
  requestCode,
  signIn,
  signOut
} from "~lib/account"
import { API_URL, ApiError } from "~lib/api"
import { Badge } from "~components/ui/Badge"
import { Button } from "~components/ui/Button"
import { Card } from "~components/ui/Card"
import { Input } from "~components/ui/Input"

const muted = "text-sm text-surface-900/60 dark:text-surface-100/60"

function problem(error: unknown): string {
  if (!(error instanceof ApiError)) return "Algo deu errado. Tente de novo."
  switch (error.code) {
    case "offline":
      return "Não consegui falar com o servidor. Confira sua conexão."
    case "invalid_request":
      return "Confira o que foi digitado."
    case "rate_limited":
      return "Muitas tentativas seguidas. Espere um minuto e tente de novo."
    case "invalid_code":
      return "Código errado. Confira o e-mail e tente de novo."
    case "code_expired":
      return "Esse código venceu ou já foi usado. Peça um novo."
    case "billing_unavailable":
      return "Não consegui cancelar a assinatura agora, então nada foi apagado. Tente de novo em instantes."
    default:
      return "Algo deu errado. Tente de novo."
  }
}

function formatDate(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString("pt-BR") : ""
}

/** Signing in with a code sent by email (the first sign-in creates the account). */
function SignIn() {
  const [email, setEmail] = useState("")
  const [code, setCode] = useState("")
  const [step, setStep] = useState<"email" | "code">("email")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function attempt(action: () => Promise<void>) {
    setBusy(true)
    setError("")
    try {
      await action()
    } catch (e) {
      setError(problem(e))
    } finally {
      setBusy(false)
    }
  }

  const sendCode = (event?: FormEvent) => {
    event?.preventDefault()
    return attempt(async () => {
      await requestCode(email)
      setStep("code")
    })
  }

  const confirm = (event: FormEvent) => {
    event.preventDefault()
    return attempt(async () => {
      await signIn(email, code)
    })
  }

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-semibold">Sua conta</h2>
      {step === "email" ? (
        <form className="flex flex-col gap-3" onSubmit={sendCode}>
          <p className={muted}>
            Entre com seu e-mail para assinar o Pro e usar a IA. Enviamos um código de 6
            dígitos; não há senha.
          </p>
          <Input
            type="email"
            autoComplete="email"
            aria-label="E-mail"
            placeholder="voce@exemplo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Button type="submit" disabled={busy}>
            {busy ? "Enviando..." : "Enviar código"}
          </Button>
        </form>
      ) : (
        <form className="flex flex-col gap-3" onSubmit={confirm}>
          <p className={muted}>
            Enviamos um código para <strong>{email}</strong>. Ele vale por 10 minutos.
          </p>
          <Input
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label="Código"
            placeholder="123456"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            required
          />
          <Button type="submit" disabled={busy || code.length !== 6}>
            {busy ? "Entrando..." : "Entrar"}
          </Button>
          <div className="flex justify-between text-xs">
            <button
              type="button"
              className="text-accent-500 underline"
              onClick={() => sendCode()}
            >
              Enviar outro código
            </button>
            <button
              type="button"
              className="text-accent-500 underline"
              onClick={() => {
                setStep("email")
                setCode("")
                setError("")
              }}
            >
              Trocar e-mail
            </button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-500">
          {error}
        </p>
      )}
    </Card>
  )
}

function subscriptionLine(account: Account): string {
  const subscription = account.subscription
  if (account.plan === "pro" && subscription) {
    if (subscription.cancelAtPeriodEnd) {
      return `Assinatura cancelada: o Pro continua até ${formatDate(subscription.renewsAt)}.`
    }
    if (subscription.status === "past_due") {
      return "O último pagamento falhou; o Stripe vai tentar de novo. Confira o cartão."
    }
    return `Renova em ${formatDate(subscription.renewsAt)}.`
  }
  return "Pro: resumo e checklist de páginas com IA, e tarefas, notas e sites bloqueados sem limite."
}

function SignedIn({ account }: { account: Account }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const pro = account.plan === "pro"

  async function billing(page: "checkout" | "portal") {
    setBusy(true)
    setError("")
    try {
      await openBilling(page)
    } catch (e) {
      if (e instanceof ApiError && e.code === "already_pro") await refreshAccount()
      else setError(problem(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Card className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Sua conta</h2>
          <Badge tone={pro ? "pro" : "neutral"}>{pro ? "Pro" : "Gratuito"}</Badge>
        </div>
        <p className={muted}>{account.email}</p>
        <Button variant="ghost" onClick={() => void signOut()}>
          Sair
        </Button>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="font-semibold">Plano</h2>
        <p className={muted}>{subscriptionLine(account)}</p>
        {pro && (
          <p className={muted}>
            IA hoje: {account.ai.usedToday} de {account.ai.dailyLimit} respostas.
          </p>
        )}
        <Button
          variant={pro ? "secondary" : "primary"}
          disabled={busy}
          onClick={() => billing(pro || account.subscription ? "portal" : "checkout")}
        >
          {pro || account.subscription ? "Gerenciar assinatura" : "Assinar o Pro"}
        </Button>
        {!pro && account.subscription && (
          <Button disabled={busy} onClick={() => billing("checkout")}>
            Assinar o Pro de novo
          </Button>
        )}
        {error && (
          <p role="alert" className="text-xs text-red-500">
            {error}
          </p>
        )}
      </Card>

      <DeleteAccount />
    </>
  )
}

/** Deleting the account, after a second click. */
function DeleteAccount() {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function remove() {
    setBusy(true)
    setError("")
    try {
      await deleteAccount()
    } catch (e) {
      setError(problem(e))
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-semibold">Excluir conta</h2>
      <p className={muted}>
        Cancela a assinatura na hora e apaga sua conta do servidor. Tarefas e notas
        continuam neste navegador.
      </p>
      {confirming ? (
        <div className="flex gap-2">
          <Button variant="danger" disabled={busy} onClick={remove}>
            {busy ? "Excluindo..." : "Excluir minha conta"}
          </Button>
          <Button variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>
            Manter
          </Button>
        </div>
      ) : (
        <Button variant="ghost" onClick={() => setConfirming(true)}>
          Excluir conta
        </Button>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-500">
          {error}
        </p>
      )}
    </Card>
  )
}

function OptionsPage() {
  const account = useAccount()
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4 p-8">
      <h1 className="text-lg font-semibold">Configurações — FocusTab AI</h1>
      {account === undefined ? null : account ? (
        <SignedIn account={account} />
      ) : (
        <SignIn />
      )}
      <a
        className="text-center text-xs text-surface-900/50 underline dark:text-surface-100/50"
        href={`${API_URL}/privacy`}
        target="_blank"
        rel="noreferrer"
      >
        Política de privacidade
      </a>
    </div>
  )
}

export default OptionsPage
