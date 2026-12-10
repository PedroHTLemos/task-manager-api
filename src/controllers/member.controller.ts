import { Response } from 'express'
import prisma from '../prisma/client'
import { AuthRequest } from '../middlewares/auth.middleware'
import { inviteMemberBody, updateMemberRoleBody } from '../validation/member.schema'

export async function inviteMember(req: AuthRequest, res: Response) {
  try {
    const { workspaceId } = req.params
    const parsed = inviteMemberBody.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message })
    }
    const { email, role } = parsed.data

    const userToInvite = await prisma.user.findUnique({ where: { email } })
    if (!userToInvite) {
      return res.status(404).json({ error: 'Usuário não encontrado.' })
    }

    const alreadyMember = await prisma.member.findUnique({
      where: {
        userId_workspaceId: {
          userId: userToInvite.id,
          workspaceId,
        },
      },
    })

    if (alreadyMember) {
      return res.status(409).json({ error: 'Usuário já é membro deste workspace.' })
    }

    const member = await prisma.member.create({
      data: {
        userId: userToInvite.id,
        workspaceId,
        role: role ?? 'MEMBER',
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    })

    return res.status(201).json(member)
  } catch (error) {
    return res.status(500).json({ error: 'Erro interno do servidor.' })
  }
}

export async function listMembers(req: AuthRequest, res: Response) {
  try {
    const { workspaceId } = req.params

    const members = await prisma.member.findMany({
      where: { workspaceId },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    })

    return res.json(members)
  } catch (error) {
    return res.status(500).json({ error: 'Erro interno do servidor.' })
  }
}

export async function updateMemberRole(req: AuthRequest, res: Response) {
  try {
    const { workspaceId, memberId } = req.params
    const parsed = updateMemberRoleBody.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message })
    }
    const { role } = parsed.data

    const member = await prisma.member.findUnique({
      where: { id: memberId },
    })

    if (!member || member.workspaceId !== workspaceId) {
      return res.status(404).json({ error: 'Membro não encontrado.' })
    }

    const workspace = await prisma.workspace.findUnique({
      where: { id: workspaceId },
    })

    if (workspace?.ownerId === member.userId) {
      return res.status(403).json({ error: 'Não é possível alterar o role do dono do workspace.' })
    }

    const updated = await prisma.member.update({
      where: { id: memberId },
      data: { role },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    })

    return res.json(updated)
  } catch (error) {
    return res.status(500).json({ error: 'Erro interno do servidor.' })
  }
}

export async function removeMember(req: AuthRequest, res: Response) {
  try {
    const { workspaceId, memberId } = req.params

    const member = await prisma.member.findUnique({
      where: { id: memberId },
    })

    if (!member || member.workspaceId !== workspaceId) {
      return res.status(404).json({ error: 'Membro não encontrado.' })
    }

    const workspace = await prisma.workspace.findUnique({
      where: { id: workspaceId },
    })

    if (workspace?.ownerId === member.userId) {
      return res.status(403).json({ error: 'Não é possível remover o dono do workspace.' })
    }

    // Remoção e desatribuição das tarefas do membro no workspace são atômicas.
    await prisma.$transaction([
      prisma.task.updateMany({
        where: { workspaceId, assigneeId: member.userId },
        data: { assigneeId: null },
      }),
      prisma.member.delete({ where: { id: memberId } }),
    ])

    return res.status(204).send()
  } catch (error) {
    return res.status(500).json({ error: 'Erro interno do servidor.' })
  }
}