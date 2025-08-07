import { useEffect, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";

interface Email {
  id: string;
  subject: string;
  from_address: string;
  to: string;
  body_text: string;
  body_html?: string;
  label: string;
  account: string;
}

interface Account {
  email: string;
  name: string;
  emailCount: number;
  monitoring: boolean;
  createdAt: string;
}

const LABELS = [
  "Interested",
  "Not Interested",
  "Meeting Booked",
  "Out of Office",
  "Spam"
];

export default function Dashboard() {
  const [emails, setEmails] = useState<Email[]>([]);
  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedAccount, setSelectedAccount] = useState<string>("all");
  const [selectedLabel, setSelectedLabel] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [suggestion, setSuggestion] = useState('')
  const [isSuggesting, setIsSuggesting] = useState(false)
  const limit = 10;

  const handleSuggestReply = async (emailId : string) => {
    setIsSuggesting(true)
    setSuggestion('')

    try{
      const response = await fetch(`/api/email/${emailId}/suggest-reply`, {
        method : 'POST',
        credentials : 'include'
      })

      if(!response.ok){
        throw new Error('failed to fetch suggestion')
      }
      const data = await response.json()
      setSuggestion(data.suggestion)
    } catch(err) {
      console.error(err)
      setSuggestion('sorry, an error occured while generating a suggestion')
    } finally {
      setIsSuggesting(false)
    }
  }

  useEffect(() => {
    fetch("/api/accounts/status", { credentials: "include" })
      .then((res) => res.json())
      .then((data) => setAccounts(data.accounts));
  }, []);

  useEffect(() => {
    const params = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
    });
    if (selectedAccount !== "all") params.set("account", selectedAccount);
    if (selectedLabel !== "all") params.set("label", selectedLabel);

    fetch(`/api/mails?${params.toString()}`, { credentials: "include" })
      .then((res) => res.json())
      .then((data) => setEmails(data.emails));
  }, [page, selectedAccount, selectedLabel]);

  useEffect(() => {
    const socket = new WebSocket("ws://localhost:8080");

    socket.onmessage = (event) => {
        try {
            const incoming: Partial<Email> = JSON.parse(event.data);

            if (
            incoming?.id &&
            incoming.subject &&
            incoming.label &&
            incoming.account
            ) {
            const matchAccount =
                selectedAccount === "all" || incoming.account === selectedAccount;
            const matchLabel =
                selectedLabel === "all" || incoming.label === selectedLabel;

            if (matchAccount && matchLabel) {
                setEmails((prev) => [incoming as Email, ...prev]);
            }
            } else {
            console.warn("Invalid email payload", incoming);
            }
        } catch (e) {
            console.error("Failed to parse WebSocket message:", e);
        }
    };

    socket.onerror = (err) => {
      console.error("WebSocket error:", err);
    };

    return () => socket.close();
  }, []);

  return (
    <div className="p-6 space-y-6">
      {/* Top Bar */}
      <div className="flex justify-between items-center">
        <div className="text-lg font-semibold">
          Monitoring {accounts.length} account{accounts.length !== 1 ? "s" : ""}
        </div>
        <Button asChild>
          <a href="/auth/login">Add Account</a>
        </Button>
      </div>

      {/* Filters */}
      <div className="flex gap-4">
        <Select value={selectedAccount} onValueChange={setSelectedAccount}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="All Accounts" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Accounts</SelectItem>
            {accounts.map((acc) => (
              <SelectItem key={acc.email} value={acc.email}>
                {acc.email}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={selectedLabel} onValueChange={setSelectedLabel}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="All Labels" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Labels</SelectItem>
            {LABELS.map((label) => (
              <SelectItem key={label} value={label}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Email Cards */}
      <div className="space-y-4">
        {emails.map((email) => (
          <Dialog key={email.id}>
            <DialogTrigger asChild>
              <Card
                className="cursor-pointer hover:shadow-lg"
                onClick={() => setSelectedEmail(email)}
              >
                <CardContent className="flex justify-between items-start p-4">
                  <div className="max-w-[80%]">
                    <div className="font-semibold">{email.subject}</div>
                    <div className="text-sm text-muted-foreground">
                      From: {email.from_address}
                    </div>
                    <div className="truncate text-sm mt-1">
                      {email.body_text.slice(0, 100)}...
                    </div>
                  </div>
                  <Badge>{email.label}</Badge>
                </CardContent>
              </Card>
            </DialogTrigger>
            <DialogContent className="max-w-4xl"> {/* Make dialog wider */}
              <div className="space-y-4 max-h-[80vh] overflow-auto">
                <h2 className="text-xl font-bold">{selectedEmail?.subject}</h2>
                <p><strong>From:</strong> {selectedEmail?.from_address}</p>
                <p><strong>Account:</strong> {selectedEmail?.account}</p>
                
                {/* Original Email Body */}
                <div
                  className="prose max-w-full border rounded p-4 bg-white"
                  dangerouslySetInnerHTML={{ __html: selectedEmail?.body_html || '' }}
                />

                {/* RAG Suggestion Section */}
                <div className="pt-4">
                  <Button 
                    onClick={() => selectedEmail && handleSuggestReply(selectedEmail.id)}
                    disabled={isSuggesting}
                  >
                    {isSuggesting ? 'Thinking...' : '✨ Suggest Reply'}
                  </Button>

                  {suggestion && (
                    <div className="mt-4 p-4 border rounded bg-gray-50">
                      <h3 className="font-semibold mb-2">Suggested Reply:</h3>
                      <textarea
                        readOnly
                        className="w-full h-40 p-2 border rounded bg-white"
                        value={suggestion}
                      />
                    </div>
                  )}
                </div>
              </div>
            </DialogContent>
          </Dialog>
        ))}
      </div>

      {/* Pagination */}
      <div className="flex justify-between pt-4">
        <Button variant="outline" onClick={() => setPage((p) => Math.max(1, p - 1))}>
          Previous
        </Button>
        <Button variant="outline" onClick={() => setPage((p) => p + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
}
