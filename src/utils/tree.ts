// ============================================================
// 树结构工具（对业务实体无侵入：内部按结构约束处理）
// ============================================================

/** 最小树节点结构约束 */
interface TreeShape<T> {
  id: string
  parentId?: string | null
  children?: T[]
}

export interface TreeNode {
  id: string
  parentId?: string | null
  children?: TreeNode[]
  [key: string]: unknown
}

/** 列表转树 */
export function listToTree<T>(list: T[], rootId: string | null = null): T[] {
  type Node = TreeShape<T>
  const map = new Map<string, Node>()
  const roots: T[] = []
  list.forEach((item) => {
    const n = item as unknown as Node
    map.set(n.id, { ...(item as object), children: [] } as unknown as Node)
  })
  list.forEach((item) => {
    const n = item as unknown as Node
    const node = map.get(n.id) as Node
    const pid = n.parentId ?? null
    if (pid === rootId || pid === null || !map.has(pid)) {
      roots.push(node as unknown as T)
    } else {
      const parent = map.get(pid) as Node
      ;(parent.children as T[]).push(node as unknown as T)
    }
  })
  return roots
}

/** 树转列表 */
export function treeToList<T>(tree: T[]): T[] {
  const result: T[] = []
  const walk = (nodes: T[]) => {
    nodes.forEach((n) => {
      result.push(n)
      const children = (n as unknown as TreeShape<T>).children
      if (children && children.length) walk(children)
    })
  }
  walk(tree)
  return result
}

/** 收集所有祖先 id */
export function collectAncestorIds(list: { id: string; parentId?: string | null }[], id: string): string[] {
  const result: string[] = []
  const findParent = (targetId: string) => {
    const node = list.find((n) => n.id === targetId)
    if (node && node.parentId) {
      result.push(node.parentId)
      findParent(node.parentId)
    }
  }
  findParent(id)
  return result
}

/** 按关键字过滤树（保留命中节点及其祖先） */
export function filterTree<T>(tree: T[], keyword: string, key = 'name'): T[] {
  if (!keyword) return tree
  const kw = keyword.toLowerCase()
  const walk = (nodes: T[]): T[] =>
    nodes
      .map((n) => {
        const children = (n as unknown as TreeShape<T>).children
        return { ...(n as object), children: children ? walk(children) : [] } as unknown as T
      })
      .filter((n) => {
        const hit = String((n as Record<string, unknown>)[key] ?? '')
          .toLowerCase()
          .includes(kw)
        const children = (n as unknown as TreeShape<T>).children
        return hit || (!!children && children.length > 0)
      })
  return walk(tree)
}
