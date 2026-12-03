import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { Toaster } from 'sonner'
import { ExportDialog } from '@/components/export/ExportDialog'
import { DemoDialog } from '@/components/home/DemoPlayer'
import { CommandPalette } from '@/components/layout/CommandPalette'
import { Footer } from '@/components/layout/Footer'
import { Navbar } from '@/components/layout/Navbar'
import { ShortcutsDialog } from '@/components/layout/ShortcutsDialog'
import { SignInDialog } from '@/components/layout/SignInDialog'
import { NewProjectDialog } from '@/components/studio/NewProjectDialog'
import { TooltipProvider } from '@/components/ui/tooltip'
import Dashboard from '@/pages/Dashboard'
import Home from '@/pages/Home'
import NotFound from '@/pages/NotFound'
import Playground from '@/pages/Playground'
import { ThemeProvider } from '@/lib/theme'

function AppShell() {
  return (
    <div className="min-h-screen bg-bg text-fg">
      <Navbar />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/docs" element={<Navigate to="/" replace />} />
          <Route path="/playground" element={<Playground />} />
          <Route path="/templates" element={<Navigate to="/" replace />} />
          <Route path="/404" element={<NotFound />} />
          <Route path="*" element={<Navigate to="/404" replace />} />
        </Routes>
      </main>
      <Footer />
      <CommandPalette />
      <ShortcutsDialog />
      <SignInDialog />
      <NewProjectDialog />
      <ExportDialog />
      <DemoDialog />
      <Toaster position="bottom-right" />
    </div>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <TooltipProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  )
}
