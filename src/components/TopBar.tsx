import { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Dumbbell,
  LogOut,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { TrackerSheet } from '../types/tracker';
import { PWAInstallButton } from './PWAInstallButton';

export type NavSection = 'grid' | 'progress' | 'backup';

interface TopBarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  sheets?: TrackerSheet[];
  activeSheetId?: string;
  onSelectSheet?: (sheetId: string) => void;
  onCreateSheet?: () => void;
  onRenameSheet?: (sheetId: string, name: string) => void;
  onDuplicateSheet?: (sheetId: string) => void;
  onDeleteSheet?: (sheetId: string) => void;
  userEmail?: string | null;
  onSignOut?: () => void;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string }> = [
  { id: 'grid', label: 'Exercises' },
  { id: 'progress', label: 'Progress' },
  { id: 'backup', label: 'Backup' },
];

export function TopBar({
  activeSection,
  onNavigate,
  sheets = [],
  activeSheetId,
  onSelectSheet,
  onCreateSheet,
  onRenameSheet,
  onDuplicateSheet,
  onDeleteSheet,
  userEmail,
  onSignOut,
}: TopBarProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [actionSheetId, setActionSheetId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [renamingSheetId, setRenamingSheetId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const activeSheet =
    sheets.find((s) => s.id === activeSheetId) ?? sheets[0] ?? null;

  useEffect(() => {
    if (!dropdownOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-header-sheet-selector]')) {
        setDropdownOpen(false);
        setActionSheetId(null);
        setConfirmDeleteId(null);
        setRenamingSheetId(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
        setActionSheetId(null);
        setConfirmDeleteId(null);
        setRenamingSheetId(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [dropdownOpen]);

  const startRename = (sheet: TrackerSheet) => {
    setActionSheetId(null);
    setConfirmDeleteId(null);
    setRenamingSheetId(sheet.id);
    setRenameDraft(sheet.name);
  };

  const commitRename = () => {
    if (!renamingSheetId || !onRenameSheet) return;
    const trimmed = renameDraft.trim().slice(0, 60);
    if (trimmed) {
      onRenameSheet(renamingSheetId, trimmed);
    }
    setRenamingSheetId(null);
    setRenameDraft('');
  };

  const showSheetSelector = sheets.length > 0 && Boolean(onSelectSheet);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-6">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <a
            href="#grid"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('grid');
            }}
            className="inline-flex items-center gap-1.5 sm:gap-2 font-display text-lg sm:text-xl font-bold tracking-tight text-[#B4436C] hover:text-[#9c355a] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#B4436C] rounded"
          >
            <Dumbbell className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>LoadLog</span>
          </a>

          {showSheetSelector && activeSheet && (
            <>
              <span className="h-5 w-px bg-slate-200 shrink-0" aria-hidden="true" />

              <div className="relative min-w-0" data-header-sheet-selector>
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen((prev) => !prev);
                    setActionSheetId(null);
                    setConfirmDeleteId(null);
                    setRenamingSheetId(null);
                  }}
                  aria-haspopup="menu"
                  aria-expanded={dropdownOpen}
                  aria-label={`Hoja actual: ${activeSheet.name}. Cambiar hoja`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] max-w-[140px] sm:max-w-[200px] rounded-lg bg-slate-100 hover:bg-slate-200/80 text-slate-800 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
                >
                  <span className="truncate">{activeSheet.name}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-150 ${
                      dropdownOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {dropdownOpen && (
                  <div
                    role="menu"
                    aria-label="Hojas de ejercicios"
                    className="absolute left-0 top-full mt-1.5 w-48 max-w-[calc(100vw-2rem)] bg-white border border-slate-200 rounded-xl shadow-lg py-1 z-50"
                  >
                    <div className="max-h-44 overflow-y-auto px-1 space-y-0.5">
                      {[...sheets].reverse().map((sheet) => {
                        const isActive = sheet.id === activeSheet.id;
                        const isRenaming = renamingSheetId === sheet.id;
                        const isActionOpen = actionSheetId === sheet.id;
                        const isConfirmDelete = confirmDeleteId === sheet.id;

                        if (isRenaming) {
                          return (
                            <form
                              key={sheet.id}
                              onSubmit={(e) => {
                                e.preventDefault();
                                commitRename();
                              }}
                              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-50 border border-slate-200"
                            >
                              <input
                                type="text"
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') {
                                    e.stopPropagation();
                                    setRenamingSheetId(null);
                                    setRenameDraft('');
                                  }
                                }}
                                maxLength={60}
                                autoFocus
                                aria-label="Nuevo nombre de la hoja"
                                className="flex-1 min-w-0 px-1.5 py-1 text-xs font-medium text-slate-900 bg-white rounded border border-slate-200 focus:outline-none focus:border-slate-400"
                              />
                              <button
                                type="submit"
                                title="Guardar nombre"
                                aria-label="Guardar nombre"
                                className="p-1 rounded text-emerald-700 hover:bg-emerald-50 cursor-pointer shrink-0"
                              >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingSheetId(null);
                                  setRenameDraft('');
                                }}
                                title="Cancelar"
                                aria-label="Cancelar"
                                className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer shrink-0"
                              >
                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </form>
                          );
                        }

                        return (
                          <div key={sheet.id} className="space-y-1">
                            <div
                              className={`flex items-center rounded-lg transition-colors ${
                                isActive
                                  ? 'bg-slate-100 text-slate-900'
                                  : 'text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  onSelectSheet?.(sheet.id);
                                  setDropdownOpen(false);
                                  setActionSheetId(null);
                                  setConfirmDeleteId(null);
                                }}
                                className="flex-1 min-w-0 flex items-center gap-2 px-2.5 py-2 text-left text-xs font-medium cursor-pointer"
                              >
                                <Check
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    isActive ? 'text-[#B4436C]' : 'opacity-0'
                                  }`}
                                  aria-hidden="true"
                                />
                                <span className="truncate">{sheet.name}</span>
                              </button>

                              {(onRenameSheet || onDuplicateSheet || onDeleteSheet) && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setConfirmDeleteId(null);
                                    setActionSheetId((prev) =>
                                      prev === sheet.id ? null : sheet.id
                                    );
                                  }}
                                  aria-label={`Opciones de ${sheet.name}`}
                                  className="p-1.5 mr-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer shrink-0"
                                >
                                  <MoreVertical className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>

                            {isActionOpen && (
                              <div className="mx-1 p-1 rounded-lg bg-slate-50 border border-slate-200/80 space-y-0.5">
                                {onRenameSheet && (
                                  <button
                                    type="button"
                                    onClick={() => startRename(sheet)}
                                    className="w-full px-2 py-1.5 rounded text-left text-[11px] font-medium text-slate-700 hover:bg-white flex items-center gap-2 cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3 text-slate-500 shrink-0" aria-hidden="true" />
                                    <span>Editar nombre</span>
                                  </button>
                                )}
                                {onDuplicateSheet && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDropdownOpen(false);
                                      setActionSheetId(null);
                                      onDuplicateSheet(sheet.id);
                                    }}
                                    className="w-full px-2 py-1.5 rounded text-left text-[11px] font-medium text-slate-700 hover:bg-white flex items-center gap-2 cursor-pointer"
                                  >
                                    <Copy className="w-3 h-3 text-slate-500 shrink-0" aria-hidden="true" />
                                    <span>Duplicar hoja</span>
                                  </button>
                                )}
                                {onDeleteSheet && !isConfirmDelete && (
                                  <button
                                    type="button"
                                    disabled={sheets.length <= 1}
                                    onClick={() => setConfirmDeleteId(sheet.id)}
                                    className="w-full px-2 py-1.5 rounded text-left text-[11px] font-medium text-red-600 hover:bg-red-50 disabled:opacity-40 disabled:pointer-events-none flex items-center gap-2 cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                                    <span>
                                      {sheets.length <= 1 ? 'Única hoja' : 'Eliminar hoja'}
                                    </span>
                                  </button>
                                )}
                                {onDeleteSheet && isConfirmDelete && (
                                  <div className="p-2 rounded bg-red-50 space-y-1.5">
                                    <p className="text-[11px] font-medium text-red-800 leading-snug">
                                      ¿Eliminar &ldquo;{sheet.name}&rdquo;?
                                    </p>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setDropdownOpen(false);
                                          setActionSheetId(null);
                                          setConfirmDeleteId(null);
                                          onDeleteSheet(sheet.id);
                                        }}
                                        className="flex-1 px-2 py-1 rounded bg-red-600 text-white text-[11px] font-semibold hover:bg-red-700 cursor-pointer"
                                      >
                                        Eliminar
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteId(null)}
                                        className="px-2 py-1 rounded border border-slate-200 bg-white text-slate-700 text-[11px] font-medium hover:bg-slate-50 cursor-pointer"
                                      >
                                        Cancelar
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {onCreateSheet && (
                      <>
                        <div className="my-1.5 border-t border-slate-100" />
                        <div className="px-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setDropdownOpen(false);
                              setActionSheetId(null);
                              setConfirmDeleteId(null);
                              onCreateSheet();
                            }}
                            className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-slate-700 hover:bg-slate-100 flex items-center gap-2 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                            <span>Nueva hoja</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.id);
                }}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-orange-600 ${
                  isActive
                    ? 'text-slate-900 border-orange-600'
                    : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <PWAInstallButton />
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              title={userEmail ? `Cerrar sesión (${userEmail})` : 'Cerrar sesión'}
              aria-label="Cerrar sesión"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
