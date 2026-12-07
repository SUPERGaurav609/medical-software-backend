import { Role } from '../models/Role.js'
import { User } from '../models/User.js'

function formatRole(doc, userCountMap = {}) {
  return {
    id: doc._id.toString(),
    slug: doc.slug,
    name: doc.name,
    description: doc.description,
    isSystem: Boolean(doc.isSystem),
    usersCount: userCountMap[doc.name] ?? 0,
    permissions: doc.permissions ?? {},
    createdAt: doc.createdAt,
  }
}

export async function getRoles(_req, res, next) {
  try {
    const [roles, counts] = await Promise.all([
      Role.find().sort({ createdAt: 1 }),
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    ])

    const userCountMap = {}
    counts.forEach((c) => {
      if (c._id) userCountMap[c._id] = c.count
    })

    return res.status(200).json({
      success: true,
      roles: roles.map((r) => formatRole(r, userCountMap)),
    })
  } catch (err) {
    return next(err)
  }
}

export async function createRole(req, res, next) {
  try {
    const { name, description, permissions } = req.body
    const trimmedName = name?.trim()

    if (!trimmedName) {
      return res.status(400).json({
        success: false,
        message: 'Role name is required',
      })
    }

    const slug = trimmedName.toLowerCase().replace(/\s+/g, '-')
    const existing = await Role.findOne({ $or: [{ name: trimmedName }, { slug }] })
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `Role "${trimmedName}" already exists`,
      })
    }

    const created = await Role.create({
      name: trimmedName,
      slug,
      description: description?.trim() || `Permissions for ${trimmedName}.`,
      isSystem: slug === 'admin',
      permissions: permissions ?? {},
    })

    const usersCount = await User.countDocuments({ role: created.name })

    return res.status(201).json({
      success: true,
      message: 'Role created successfully',
      role: formatRole(created, { [created.name]: usersCount }),
    })
  } catch (err) {
    return next(err)
  }
}

export async function updateRole(req, res, next) {
  try {
    const role = await Role.findById(req.params.id)
    if (!role) {
      return res.status(404).json({
        success: false,
        message: 'Role not found',
      })
    }

    const { name, description } = req.body
    const trimmedName = name?.trim()
    if (!trimmedName) {
      return res.status(400).json({
        success: false,
        message: 'Role name is required',
      })
    }

    const slug = trimmedName.toLowerCase().replace(/\s+/g, '-')
    if (slug !== role.slug) {
      const duplicate = await Role.findOne({
        $or: [{ name: trimmedName }, { slug }],
        _id: { $ne: req.params.id },
      })
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: `Role "${trimmedName}" already exists`,
        })
      }
      role.slug = slug
    }

    role.name = trimmedName
    role.description = description?.trim() || `Permissions for ${trimmedName}.`
    await role.save()

    const usersCount = await User.countDocuments({ role: role.name })

    return res.status(200).json({
      success: true,
      message: 'Role updated successfully',
      role: formatRole(role, { [role.name]: usersCount }),
    })
  } catch (err) {
    return next(err)
  }
}

export async function updateRolePermissions(req, res, next) {
  try {
    const role = await Role.findById(req.params.id)
    if (!role) {
      return res.status(404).json({
        success: false,
        message: 'Role not found',
      })
    }

    const { permissions } = req.body
    if (!permissions || typeof permissions !== 'object') {
      return res.status(400).json({
        success: false,
        message: 'Valid permissions object is required',
      })
    }

    role.permissions = permissions
    role.markModified('permissions')
    await role.save()

    const usersCount = await User.countDocuments({ role: role.name })

    return res.status(200).json({
      success: true,
      message: `Permissions updated for ${role.name}`,
      role: formatRole(role, { [role.name]: usersCount }),
    })
  } catch (err) {
    return next(err)
  }
}

export async function deleteRole(req, res, next) {
  try {
    const role = await Role.findById(req.params.id)
    if (!role) {
      return res.status(404).json({
        success: false,
        message: 'Role not found',
      })
    }

    if (role.isSystem || role.slug === 'admin') {
      return res.status(400).json({
        success: false,
        message: 'System Admin role cannot be deleted',
      })
    }

    await Role.findByIdAndDelete(req.params.id)

    return res.status(200).json({
      success: true,
      message: 'Role deleted successfully',
    })
  } catch (err) {
    return next(err)
  }
}
