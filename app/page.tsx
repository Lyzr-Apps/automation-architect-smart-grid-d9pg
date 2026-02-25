'use client'

import React, { useState, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Loader2, ChevronDown, ChevronUp, Copy, Check, AlertTriangle, ArrowRight, Zap, Code2, Cpu, FileCode, BookOpen, ShieldAlert, ChevronRight, Terminal, Workflow, Sparkles, Circle } from 'lucide-react'

// ===================== CONSTANTS =====================

const AGENT_ID = '699ed02a86db8df09a1d9a2c'
const AGENT_NAME = 'Automation Architect'

const THEME_VARS = {
  '--background': '235 40% 4%',
  '--foreground': '210 40% 95%',
  '--card': '235 35% 7%',
  '--card-foreground': '210 40% 95%',
  '--popover': '235 35% 7%',
  '--popover-foreground': '210 40% 95%',
  '--primary': '217 91% 60%',
  '--primary-foreground': '235 40% 4%',
  '--secondary': '235 25% 14%',
  '--secondary-foreground': '210 40% 95%',
  '--muted': '235 25% 12%',
  '--muted-foreground': '215 20% 55%',
  '--accent': '187 94% 43%',
  '--accent-foreground': '235 40% 4%',
  '--destructive': '0 84% 60%',
  '--destructive-foreground': '210 40% 98%',
  '--border': '235 25% 16%',
  '--input': '235 25% 14%',
  '--ring': '217 91% 60%',
} as React.CSSProperties

// ===================== TYPES =====================

interface WorkflowResponse {
  executive_summary?: string
  is_clarification_needed?: boolean
  clarifying_questions?: string[]
  recommended_platform?: string
  platform_reasoning?: string
  visual_flow?: string[]
  workflow_payload?: string
  payload_language?: string
  import_instructions?: string[]
  complexity?: string
  complexity_reasoning?: string
  edge_cases?: string[]
}

interface HistoryEntry {
  id: string
  query: string
  platform: string
  response: WorkflowResponse
  timestamp: string
  expanded: boolean
}

// ===================== SAMPLE DATA =====================

const SAMPLE_DATA: WorkflowResponse = {
  executive_summary: "This automation monitors a Google Sheets spreadsheet for new rows, creates a corresponding task in Asana with the row data, and sends a Slack notification to a designated channel with task details. It handles error scenarios including invalid data formats and API rate limiting.",
  is_clarification_needed: false,
  clarifying_questions: [],
  recommended_platform: "Zapier",
  platform_reasoning: "Zapier is the ideal choice here because it has native, well-maintained integrations for all three services (Google Sheets, Asana, and Slack) with robust trigger support for new rows. The linear workflow pattern (trigger > create > notify) maps perfectly to Zapier's sequential Zap structure, and no complex branching or data transformation is required.",
  visual_flow: [
    "Google Sheets: New Row Trigger",
    "Data Validation Filter",
    "Asana: Create Task",
    "Slack: Send Channel Message",
    "Error Handler: Log & Alert"
  ],
  workflow_payload: `{
  "name": "Sheets-to-Asana-Slack Automation",
  "trigger": {
    "app": "google_sheets",
    "event": "new_spreadsheet_row",
    "config": {
      "spreadsheet_id": "{{your_spreadsheet_id}}",
      "worksheet": "Sheet1",
      "trigger_column": "A"
    }
  },
  "actions": [
    {
      "app": "filter",
      "event": "only_continue_if",
      "config": {
        "conditions": [
          { "field": "{{col_A}}", "operator": "exists" },
          { "field": "{{col_B}}", "operator": "is_not_empty" }
        ]
      }
    },
    {
      "app": "asana",
      "event": "create_task",
      "config": {
        "workspace": "{{your_workspace_gid}}",
        "project": "{{your_project_gid}}",
        "name": "{{col_A}} - {{col_B}}",
        "notes": "Auto-created from Google Sheets row.\\nDetails: {{col_C}}",
        "assignee": "{{col_D}}",
        "due_on": "{{col_E}}"
      }
    },
    {
      "app": "slack",
      "event": "send_channel_message",
      "config": {
        "channel": "#project-updates",
        "message": "New task created in Asana:\\n*{{col_A}}*\\nAssigned to: {{col_D}}\\nDue: {{col_E}}"
      }
    }
  ]
}`,
  payload_language: "json",
  import_instructions: [
    "Log into your Zapier account and click 'Create Zap' from the dashboard.",
    "Set the Trigger app to 'Google Sheets' and select 'New Spreadsheet Row' as the event.",
    "Connect your Google account and select the target spreadsheet and worksheet.",
    "Add a Filter step: set conditions to ensure Column A exists and Column B is not empty.",
    "Add an Action step: select 'Asana' > 'Create Task'. Map the spreadsheet columns to task fields.",
    "Add another Action step: select 'Slack' > 'Send Channel Message'. Configure the channel and message template.",
    "Test each step individually using the 'Test' button to verify data flows correctly.",
    "Turn on your Zap and monitor the Task History for the first few automated runs."
  ],
  complexity: "Medium",
  complexity_reasoning: "This workflow involves three distinct services with data mapping between them, includes a validation filter step, and requires error handling for API failures. While the flow is linear (no branching), the multi-service coordination and data transformation push it beyond 'Simple' into 'Medium' territory.",
  edge_cases: [
    "Empty or malformed rows: The filter step catches rows missing required data in columns A or B, preventing incomplete tasks from being created.",
    "Google Sheets API rate limits: If many rows are added simultaneously, Zapier's built-in throttling queues triggers. For bulk imports, consider using a batch trigger instead.",
    "Asana assignee not found: If the email in Column D doesn't match an Asana workspace member, the task will be created without an assignee. Add a Formatter step to validate the email first.",
    "Slack channel permissions: The Zapier Slack bot must be invited to the target channel. If posting fails, the Zap will show an error but the Asana task will already be created (partial execution).",
    "Duplicate detection: Google Sheets 'New Row' triggers on any new row including duplicates. Consider adding a Lookup step to check for existing Asana tasks before creating."
  ]
}

// ===================== HELPERS =====================

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function getComplexityColor(complexity: string): string {
  const lower = (complexity ?? '').toLowerCase()
  if (lower === 'simple') return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
  if (lower === 'medium') return 'bg-amber-500/20 text-amber-400 border-amber-500/30'
  if (lower === 'complex') return 'bg-red-500/20 text-red-400 border-red-500/30'
  return 'bg-blue-500/20 text-blue-400 border-blue-500/30'
}

function getPlatformIcon(platform: string) {
  const lower = (platform ?? '').toLowerCase()
  if (lower.includes('zapier')) return <Zap className="h-4 w-4" />
  if (lower.includes('make')) return <Workflow className="h-4 w-4" />
  if (lower.includes('n8n')) return <Cpu className="h-4 w-4" />
  if (lower.includes('langchain')) return <Sparkles className="h-4 w-4" />
  if (lower.includes('custom')) return <Code2 className="h-4 w-4" />
  return <Terminal className="h-4 w-4" />
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 15)
}

// ===================== SUB-COMPONENTS =====================

function LoadingSkeleton() {
  return (
    <div className="space-y-6 py-4">
      <div className="flex items-center gap-3 mb-6">
        <Loader2 className="h-5 w-5 animate-spin text-blue-400" />
        <span className="text-sm text-blue-300">Analyzing your automation requirements...</span>
      </div>
      <div className="space-y-4">
        <div className="animate-pulse bg-muted rounded-lg h-20 w-full" />
        <div className="flex gap-3">
          <div className="animate-pulse bg-muted rounded-full h-8 w-28" />
          <div className="animate-pulse bg-muted rounded-full h-8 w-24" />
        </div>
        <div className="animate-pulse bg-muted rounded-lg h-12 w-full" />
        <div className="animate-pulse bg-muted rounded-lg h-40 w-full" />
        <div className="animate-pulse bg-muted rounded-lg h-32 w-full" />
      </div>
    </div>
  )
}

function VisualFlowDiagram({ steps }: { steps: string[] }) {
  const safeSteps = Array.isArray(steps) ? steps : []
  if (safeSteps.length === 0) return null

  return (
    <div className="w-full overflow-x-auto pb-4">
      <div className="flex items-center gap-1 min-w-max px-2 py-4">
        {safeSteps.map((step, idx) => (
          <React.Fragment key={idx}>
            <div className="relative flex-shrink-0 group">
              <div className="relative bg-gradient-to-br from-blue-500/10 to-cyan-500/10 border border-blue-500/20 rounded-xl px-4 py-3 min-w-[160px] max-w-[200px] transition-all duration-200 hover:border-blue-400/40 hover:shadow-lg hover:shadow-blue-500/10">
                <div className="flex items-center gap-2 mb-1">
                  <div className="flex items-center justify-center w-5 h-5 rounded-full bg-blue-500/20 text-blue-400 text-xs font-mono font-bold flex-shrink-0">
                    {idx + 1}
                  </div>
                </div>
                <p className="text-xs text-foreground/90 leading-snug break-words">{step}</p>
              </div>
            </div>
            {idx < safeSteps.length - 1 && (
              <div className="flex-shrink-0 flex items-center px-1">
                <ArrowRight className="h-4 w-4 text-blue-400/60" />
              </div>
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  )
}

function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code ?? '')
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback
      const textarea = document.createElement('textarea')
      textarea.value = code ?? ''
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }, [code])

  return (
    <div className="relative rounded-xl border border-border bg-[#0d0d14] overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-secondary/30">
        <div className="flex items-center gap-2">
          <FileCode className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-xs font-mono text-muted-foreground uppercase tracking-wider">{language ?? 'code'}</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleCopy}
          className="h-7 px-2.5 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span className="text-emerald-400">Copied!</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy</span>
            </>
          )}
        </Button>
      </div>
      <ScrollArea className="max-h-[400px]">
        <pre className="p-4 text-sm font-mono text-foreground/90 leading-relaxed overflow-x-auto">
          <code>{code ?? ''}</code>
        </pre>
      </ScrollArea>
    </div>
  )
}

function ImportInstructions({ steps }: { steps: string[] }) {
  const safeSteps = Array.isArray(steps) ? steps : []
  if (safeSteps.length === 0) return null

  return (
    <div className="space-y-3">
      {safeSteps.map((step, idx) => (
        <div key={idx} className="flex gap-3 group">
          <div className="flex-shrink-0 flex items-start pt-0.5">
            <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-mono font-bold group-hover:bg-blue-500/20 transition-colors">
              {idx + 1}
            </div>
          </div>
          <div className="flex-1 pt-1">
            <p className="text-sm text-foreground/85 leading-relaxed">{formatInline(step)}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

function EdgeCasesSection({ cases }: { cases: string[] }) {
  const safeCases = Array.isArray(cases) ? cases : []
  const [isOpen, setIsOpen] = useState(false)

  if (safeCases.length === 0) return null

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger asChild>
        <Button variant="ghost" className="w-full justify-between h-auto py-3 px-4 hover:bg-secondary/50">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-400" />
            <span className="text-sm font-medium">Edge Cases & Warnings</span>
            <Badge variant="outline" className="ml-1 text-xs border-amber-500/30 text-amber-400 bg-amber-500/10">{safeCases.length}</Badge>
          </div>
          {isOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="px-4 pb-4 space-y-3 pt-2">
          {safeCases.map((edgeCase, idx) => (
            <div key={idx} className="flex gap-3 p-3 rounded-lg bg-amber-500/5 border border-amber-500/10">
              <ShieldAlert className="h-4 w-4 text-amber-400 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-foreground/80 leading-relaxed">{formatInline(edgeCase)}</p>
            </div>
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

function ClarificationCard({ questions, onResubmit }: { questions: string[]; onResubmit: (answer: string) => void }) {
  const safeQuestions = Array.isArray(questions) ? questions : []
  const [answer, setAnswer] = useState('')

  return (
    <Card className="border-amber-500/20 bg-card">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-amber-400" />
          <CardTitle className="text-lg">Clarification Needed</CardTitle>
        </div>
        <CardDescription>Please provide more details to design your workflow accurately.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          {safeQuestions.map((q, idx) => (
            <div key={idx} className="flex gap-2 p-3 rounded-lg bg-amber-500/5 border border-amber-500/10">
              <ChevronRight className="h-4 w-4 text-amber-400 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-foreground/85">{q}</p>
            </div>
          ))}
        </div>
        <Textarea
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="Provide your answers here..."
          className="min-h-[100px] bg-secondary/50 border-border resize-none"
        />
      </CardContent>
      <CardFooter>
        <Button
          onClick={() => { if (answer.trim()) onResubmit(answer.trim()) }}
          disabled={!answer.trim()}
          className="bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white border-0"
        >
          <ArrowRight className="h-4 w-4 mr-2" />
          Resubmit with Details
        </Button>
      </CardFooter>
    </Card>
  )
}

function WorkflowResult({ data }: { data: WorkflowResponse }) {
  return (
    <div className="space-y-5">
      {/* Executive Summary */}
      {data?.executive_summary && (
        <Card className="border-blue-500/15 bg-gradient-to-br from-blue-500/5 to-cyan-500/5">
          <CardContent className="pt-5 pb-5">
            <div className="flex items-start gap-3">
              <Sparkles className="h-5 w-5 text-blue-400 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-foreground/90 leading-relaxed">
                {renderMarkdown(data.executive_summary)}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Platform & Complexity Badges */}
      <div className="flex flex-wrap items-center gap-3">
        {data?.recommended_platform && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20">
            {getPlatformIcon(data.recommended_platform)}
            <span className="text-sm font-medium text-blue-300">{data.recommended_platform}</span>
          </div>
        )}
        {data?.complexity && (
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border ${getComplexityColor(data.complexity)}`}>
            <Circle className="h-2.5 w-2.5 fill-current" />
            <span className="text-sm font-medium">{data.complexity}</span>
          </div>
        )}
        {data?.payload_language && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary border border-border">
            <Code2 className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs font-mono text-muted-foreground uppercase">{data.payload_language}</span>
          </div>
        )}
      </div>

      {/* Platform Reasoning */}
      {data?.platform_reasoning && (
        <Card className="bg-card border-border">
          <CardHeader className="pb-2 pt-4 px-5">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-muted-foreground" />
              <CardTitle className="text-sm font-medium text-muted-foreground">Platform Reasoning</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="px-5 pb-4">
            <div className="text-sm text-foreground/80 leading-relaxed">
              {renderMarkdown(data.platform_reasoning)}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Visual Flow */}
      {Array.isArray(data?.visual_flow) && data.visual_flow.length > 0 && (
        <Card className="bg-card border-border">
          <CardHeader className="pb-2 pt-4 px-5">
            <div className="flex items-center gap-2">
              <Workflow className="h-4 w-4 text-blue-400" />
              <CardTitle className="text-sm font-medium">Workflow Flow</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="px-5 pb-4">
            <VisualFlowDiagram steps={data.visual_flow} />
          </CardContent>
        </Card>
      )}

      {/* Workflow Payload */}
      {data?.workflow_payload && (
        <Card className="bg-card border-border">
          <CardHeader className="pb-2 pt-4 px-5">
            <div className="flex items-center gap-2">
              <FileCode className="h-4 w-4 text-cyan-400" />
              <CardTitle className="text-sm font-medium">Workflow Payload</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="px-5 pb-4">
            <CodeBlock code={data.workflow_payload} language={data?.payload_language ?? 'code'} />
          </CardContent>
        </Card>
      )}

      {/* Complexity Reasoning */}
      {data?.complexity_reasoning && (
        <Card className="bg-card border-border">
          <CardHeader className="pb-2 pt-4 px-5">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-muted-foreground" />
              <CardTitle className="text-sm font-medium text-muted-foreground">Complexity Analysis</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="px-5 pb-4">
            <div className="text-sm text-foreground/80 leading-relaxed">
              {renderMarkdown(data.complexity_reasoning)}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Import Instructions */}
      {Array.isArray(data?.import_instructions) && data.import_instructions.length > 0 && (
        <Card className="bg-card border-border">
          <CardHeader className="pb-2 pt-4 px-5">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-emerald-400" />
              <CardTitle className="text-sm font-medium">Import Instructions</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="px-5 pb-4">
            <ImportInstructions steps={data.import_instructions} />
          </CardContent>
        </Card>
      )}

      {/* Edge Cases */}
      {Array.isArray(data?.edge_cases) && data.edge_cases.length > 0 && (
        <Card className="bg-card border-border overflow-hidden">
          <EdgeCasesSection cases={data.edge_cases} />
        </Card>
      )}
    </div>
  )
}

function HistoryItem({ entry, onToggle }: { entry: HistoryEntry; onToggle: () => void }) {
  return (
    <Card className="bg-card border-border">
      <button onClick={onToggle} className="w-full text-left">
        <CardHeader className="py-3 px-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <Zap className="h-4 w-4 text-blue-400 flex-shrink-0" />
              <span className="text-sm text-foreground/90 truncate">{entry.query}</span>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0 ml-3">
              {entry.response?.recommended_platform && (
                <Badge variant="outline" className="text-xs border-blue-500/30 text-blue-400 bg-blue-500/10">{entry.response.recommended_platform}</Badge>
              )}
              <span className="text-xs text-muted-foreground">{entry.timestamp}</span>
              {entry.expanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
            </div>
          </div>
        </CardHeader>
      </button>
      {entry.expanded && (
        <CardContent className="px-5 pb-5 pt-0">
          <Separator className="mb-4" />
          {entry.response?.is_clarification_needed ? (
            <div className="space-y-2">
              <p className="text-sm text-amber-400 font-medium">Clarification was requested</p>
              {Array.isArray(entry.response?.clarifying_questions) && entry.response.clarifying_questions.map((q, i) => (
                <p key={i} className="text-sm text-foreground/70 ml-4">- {q}</p>
              ))}
            </div>
          ) : (
            <WorkflowResult data={entry.response} />
          )}
        </CardContent>
      )}
    </Card>
  )
}

function AgentStatusCard({ isActive }: { isActive: boolean }) {
  return (
    <Card className="bg-card border-border">
      <CardContent className="py-3 px-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`h-2 w-2 rounded-full ${isActive ? 'bg-blue-400 animate-pulse' : 'bg-emerald-400'}`} />
            <div>
              <p className="text-xs font-medium text-foreground/90">{AGENT_NAME}</p>
              <p className="text-xs text-muted-foreground">Workflow design &amp; code generation</p>
            </div>
          </div>
          <Badge variant="outline" className={`text-xs ${isActive ? 'border-blue-500/30 text-blue-400 bg-blue-500/10' : 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10'}`}>
            {isActive ? 'Processing' : 'Ready'}
          </Badge>
        </div>
      </CardContent>
    </Card>
  )
}

// ===================== ERROR BOUNDARY =====================

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ===================== MAIN PAGE =====================

export default function Page() {
  const [query, setQuery] = useState('')
  const [platform, setPlatform] = useState('auto')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [currentResponse, setCurrentResponse] = useState<WorkflowResponse | null>(null)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [showSampleData, setShowSampleData] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const resultsRef = useRef<HTMLDivElement>(null)

  const handleSubmit = useCallback(async (message?: string) => {
    const finalQuery = message ?? query
    if (!finalQuery.trim()) return

    setLoading(true)
    setError(null)
    setCurrentResponse(null)
    setActiveAgentId(AGENT_ID)

    try {
      const platformHint = platform !== 'auto' ? `\n\nPreferred platform: ${platform}` : ''
      const result = await callAIAgent(finalQuery + platformHint, AGENT_ID)

      if (result.success) {
        const agentData: WorkflowResponse = result?.response?.result ?? {}
        setCurrentResponse(agentData)

        // Add to history
        const now = new Date()
        const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        setHistory(prev => [{
          id: generateId(),
          query: finalQuery,
          platform: platform,
          response: agentData,
          timestamp: timeStr,
          expanded: false
        }, ...prev])

        // Scroll to results
        setTimeout(() => {
          resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }, 100)
      } else {
        setError(result?.error ?? result?.response?.message ?? 'An unexpected error occurred. Please try again.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error. Please check your connection and try again.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }, [query, platform])

  const handleResubmit = useCallback((answer: string) => {
    const combined = `${query}\n\nAdditional details: ${answer}`
    setQuery(combined)
    handleSubmit(combined)
  }, [query, handleSubmit])

  const toggleHistoryItem = useCallback((id: string) => {
    setHistory(prev => prev.map(item =>
      item.id === id ? { ...item, expanded: !item.expanded } : item
    ))
  }, [])

  const displayData = showSampleData && !currentResponse ? SAMPLE_DATA : currentResponse

  return (
    <ErrorBoundary>
      <div style={THEME_VARS} className="min-h-screen bg-background text-foreground">
        {/* Background Gradient Accents */}
        <div className="fixed inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-40 -right-40 w-96 h-96 bg-blue-500/5 rounded-full blur-3xl" />
          <div className="absolute top-1/2 -left-40 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl" />
        </div>

        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          {/* Header */}
          <div className="text-center mb-10">
            <div className="flex items-center justify-center gap-3 mb-3">
              <div className="p-2.5 rounded-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 border border-blue-500/20">
                <Workflow className="h-6 w-6 text-blue-400" />
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight bg-gradient-to-r from-blue-400 via-cyan-400 to-blue-300 bg-clip-text text-transparent">
                Automation Architect
              </h1>
            </div>
            <p className="text-muted-foreground text-sm sm:text-base max-w-lg mx-auto">
              Transform ideas into executable automation workflows
            </p>
          </div>

          {/* Sample Data Toggle */}
          <div className="flex items-center justify-end gap-2 mb-6">
            <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">
              Sample Data
            </Label>
            <Switch
              id="sample-toggle"
              checked={showSampleData}
              onCheckedChange={setShowSampleData}
            />
          </div>

          {/* Input Section */}
          <Card className="bg-card border-border mb-8">
            <CardContent className="pt-6 pb-5 space-y-4">
              <div>
                <Textarea
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Describe the automation you want to build... e.g., 'When a new row is added in Google Sheets, create a task in Asana and notify the team on Slack'"
                  className="min-h-[120px] bg-secondary/50 border-border text-foreground placeholder:text-muted-foreground resize-none text-sm leading-relaxed focus-visible:ring-blue-500/50"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                      handleSubmit()
                    }
                  }}
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
                <div className="flex-1">
                  <Label className="text-xs text-muted-foreground mb-1.5 block">Platform Preference (optional)</Label>
                  <Select value={platform} onValueChange={setPlatform}>
                    <SelectTrigger className="bg-secondary/50 border-border h-10">
                      <SelectValue placeholder="Auto-detect (Recommended)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">Auto-detect (Recommended)</SelectItem>
                      <SelectItem value="Zapier">Zapier</SelectItem>
                      <SelectItem value="Make.com">Make.com</SelectItem>
                      <SelectItem value="n8n">n8n</SelectItem>
                      <SelectItem value="LangChain">LangChain</SelectItem>
                      <SelectItem value="Custom Code">Custom Code</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Button
                  onClick={() => handleSubmit()}
                  disabled={loading || !query.trim()}
                  className="h-10 px-6 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white border-0 shadow-lg shadow-blue-500/20 transition-all duration-200 hover:shadow-blue-500/30"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Designing...
                    </>
                  ) : (
                    <>
                      <Zap className="h-4 w-4 mr-2" />
                      Design Workflow
                    </>
                  )}
                </Button>
              </div>

              <p className="text-xs text-muted-foreground">
                Press Ctrl+Enter to submit. The agent will analyze your request and generate a complete, copy-ready automation workflow.
              </p>
            </CardContent>
          </Card>

          {/* Error Display */}
          {error && (
            <Card className="border-red-500/20 bg-red-500/5 mb-6">
              <CardContent className="py-4 px-5">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-red-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-red-400 mb-1">Error</p>
                    <p className="text-sm text-foreground/70">{error}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Loading State */}
          {loading && (
            <Card className="bg-card border-border mb-6">
              <CardContent className="pt-4 pb-4 px-5">
                <LoadingSkeleton />
              </CardContent>
            </Card>
          )}

          {/* Results */}
          <div ref={resultsRef}>
            {displayData && !loading && (
              <div className="space-y-6 mb-8">
                {displayData?.is_clarification_needed ? (
                  <ClarificationCard
                    questions={displayData?.clarifying_questions ?? []}
                    onResubmit={handleResubmit}
                  />
                ) : (
                  <WorkflowResult data={displayData} />
                )}
              </div>
            )}
          </div>

          {/* Empty State (no sample, no response) */}
          {!displayData && !loading && !error && (
            <div className="text-center py-16">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-secondary/50 border border-border mb-4">
                <Terminal className="h-7 w-7 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-medium text-foreground/80 mb-2">Ready to Design</h3>
              <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
                Describe the automation you need above. The Automation Architect will analyze your requirements and generate a complete workflow with copy-ready code, import instructions, and edge case handling.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {['Google Sheets + Slack', 'Email to CRM', 'Data Pipeline', 'API Webhook'].map((ex) => (
                  <button
                    key={ex}
                    onClick={() => setQuery(`Build an automation for: ${ex}`)}
                    className="text-xs px-3 py-1.5 rounded-full bg-secondary/50 border border-border text-muted-foreground hover:text-foreground hover:border-blue-500/30 transition-all duration-200"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* History */}
          {history.length > 0 && (
            <div className="mt-10">
              <div className="flex items-center gap-2 mb-4">
                <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Session History</h2>
                <Badge variant="outline" className="text-xs">{history.length}</Badge>
              </div>
              <div className="space-y-3">
                {history.map((entry) => (
                  <HistoryItem
                    key={entry.id}
                    entry={entry}
                    onToggle={() => toggleHistoryItem(entry.id)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Agent Status */}
          <div className="mt-10">
            <AgentStatusCard isActive={!!activeAgentId} />
          </div>
        </div>
      </div>
    </ErrorBoundary>
  )
}
