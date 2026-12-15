import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";
import { normalizeSchoolInviteCode } from "../../shared/highSchoolInvitationCode";

const searchPages = [
  ["Find a League", "client/src/pages/LeagueSearch.tsx"],
  ["Find a Team", "client/src/pages/TeamSearch.tsx"],
] as const;

function createComponent(source: string) {
  const compiled = ts.transpileModule(source.replaceAll("import.meta.env", "({ VITE_API_BASE_URL: '' })"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const state: unknown[] = [];
  let stateCursor = 0;
  const navigateCalls: string[] = [];
  const exports: Record<string, unknown> = {};
  const icons = { Search: "Search", Clock: "Clock", CheckCircle: "CheckCircle", Users: "Users" };
  const alertDialog = new Proxy({}, { get: (_target, key) => String(key) });
  const modules: Record<string, unknown> = {
    "react/jsx-runtime": {
      Fragment: "Fragment",
      jsx: (type: unknown, props: Record<string, unknown>) => ({ type, props }),
      jsxs: (type: unknown, props: Record<string, unknown>) => ({ type, props }),
    },
    react: {
      useState(initial: unknown) {
        const index = stateCursor++;
        if (!(index in state)) state[index] = initial;
        return [state[index], (next: unknown) => {
          state[index] = typeof next === "function" ? (next as (previous: unknown) => unknown)(state[index]) : next;
        }];
      },
    },
    "@tanstack/react-query": {
      useQuery: () => ({ data: [], isLoading: false, error: null }),
      useMutation: () => ({ isPending: false, mutate: () => undefined }),
      useQueryClient: () => ({ invalidateQueries: async () => undefined }),
    },
    "lucide-react": icons,
    "@/hooks/useAuth": { useAuth: () => ({ user: { id: "test-coach" } }) },
    "@/hooks/use-toast": { useToast: () => ({ toast: () => undefined }) },
    wouter: { useLocation: () => ["/", (path: string) => navigateCalls.push(path)] },
    "@/lib/queryClient": { apiRequest: async () => ({ json: async () => [] }), getImageUrl: (url: string) => url },
    "@/lib/authUtils": { isUnauthorizedError: () => false },
    "@shared/highSchoolInvitationCode": { normalizeSchoolInviteCode },
    "@/components/ui/alert-dialog": alertDialog,
  };
  vm.runInNewContext(compiled, {
    exports,
    require(name: string) {
      if (name in modules) return modules[name];
      throw new Error(`Unexpected component dependency: ${name}`);
    },
  });
  const component = exports.default as () => unknown;
  return {
    render() {
      stateCursor = 0;
      return component();
    },
    navigateCalls,
  };
}

function findNode(root: unknown, predicate: (node: any) => boolean): any {
  if (Array.isArray(root)) {
    for (const child of root) {
      const found = findNode(child, predicate);
      if (found) return found;
    }
    return undefined;
  }
  if (!root || typeof root !== "object") return undefined;
  const node = root as { type?: unknown; props?: Record<string, unknown> };
  if (node.props && predicate(node)) return node;
  return findNode(node.props?.children, predicate);
}

for (const [pageName, pagePath] of searchPages) {
  test(`${pageName} hands a six-character coach code to onboarding`, async () => {
    const source = await readFile(pagePath, "utf8");
    const page = createComponent(source);
    const code = "AB234C";
    let tree = page.render();

    const searchInput = findNode(tree, node => node.props["data-testid"] === "input-search");
    assert.ok(searchInput, "search input is rendered");
    (searchInput.props.onChange as (event: unknown) => void)({ target: { value: code.toLowerCase() } });

    tree = page.render();
    const findButton = findNode(tree, node => node.props["data-testid"] === "button-find");
    assert.ok(findButton, "Find button is rendered");
    (findButton.props.onClick as () => void)();

    tree = page.render();
    const continueButton = findNode(tree, node =>
      node.props["data-testid"] === "school-invite-code-action" &&
      findNode(node.props.children, child => child.props?.onClick) !== undefined,
    );
    assert.ok(continueButton, "invite code handoff is rendered");
    const action = findNode(continueButton.props.children, child => child.props?.onClick);
    (action.props.onClick as () => void)();
    assert.deepEqual(page.navigateCalls, [`/high-school/onboarding?inviteCode=${code}`]);
  });
}
