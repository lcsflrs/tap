# Módulo: Landing Page e Políticas

**Prioridade:** P3

## Landing page (`/`)

**Arquivo:** `src/app/page.tsx`

Página de marketing com seções em `src/app/(landing-page)/`:

| Seção | Arquivo | Conteúdo |
|-------|---------|----------|
| Header | `header.tsx` | Navegação |
| Hero | `hero.section.tsx` | Chamada principal |
| Research | `research.section.tsx` | Seção de pesquisa/destaques |
| Contact | `contact.section.tsx` | Formulário de contato |
| Footer | `footer.tsx` | Rodapé |

### Comportamento

- Define `bg-dark-gray-1` no `#html-div`
- Não faz chamadas de API
- Código antigo comentado (versão minimalista com logo Tap)

### Analytics

Scripts em `src/app/layout.tsx`:
- Google Analytics (`gtag`)
- Microsoft Clarity

## Política de privacidade (`/policy`)

**Arquivo:** `src/app/(policies)/policy/page.tsx`

- Página estática em português
- Conformidade LGPD
- Link acessível no `RegisterModal` ("Ver política de privacidade")

## Critérios de aceite

- [ ] Landing page renderiza todas as seções
- [ ] Link para `/policy` funcional no modal de login
- [ ] Analytics carregam (se mantidos no novo repo)

## Notas para novo repo

- Landing pode ser site separado ou integrada
- Avaliar CMS para conteúdo de marketing
- Política de privacidade pode ser markdown estático
