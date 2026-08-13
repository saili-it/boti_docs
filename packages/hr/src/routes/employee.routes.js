import { activeSchoolId, BadRequestError } from '@boti/core';
import {
  createEmployeeSchema,
  updateEmployeeSchema,
  archiveEmployeeSchema,
  deleteEmployeeSchema,
  listEmployeeQuery,
} from '../schemas/employee.schema.js';
import {
  createContractSchema,
  updateContractSchema,
  saveAvailabilitySchema,
  availabilityQuery,
  setUnitesSchema,
  CONTRACT_KINDS,
  CONTRACT_LABELS,
} from '../schemas/contrat.schema.js';
import { employeeService } from '../services/employee.service.js';
import { contratService } from '../services/contrat.service.js';
import { employeeDocumentService } from '../services/employee-document.service.js';

/** CRUD for Employees — scoped to the active établissement. */
export default async function employeeRoutes(fastify) {
  const canRead = { preHandler: [fastify.authenticate, fastify.authorize('employee:read')] };
  const canWrite = { preHandler: [fastify.authenticate, fastify.authorize('employee:write')] };
  const canDelete = { preHandler: [fastify.authenticate, fastify.authorize('employee:delete')] };

  // Normalize empty-string email to null before persisting.
  const clean = (body) => ({ ...body, email: body.email || null });

  fastify.get('/', canRead, async (request) => {
    const query = listEmployeeQuery.parse(request.query);
    return { employees: await employeeService.list(activeSchoolId(request), query) };
  });

  fastify.get('/:id', canRead, async (request) => ({
    employee: await employeeService.getById(activeSchoolId(request), request.params.id),
  }));

  fastify.post('/', canWrite, async (request, reply) => {
    const scope = activeSchoolId(request);
    const body = createEmployeeSchema.parse(request.body);
    const employee = await employeeService.create(scope, clean(body));
    return reply.code(201).send({ employee });
  });

  fastify.put('/:id', canWrite, async (request) => {
    const scope = activeSchoolId(request);
    const body = updateEmployeeSchema.parse(request.body);
    return { employee: await employeeService.update(scope, request.params.id, clean(body)) };
  });

  fastify.put('/:id/archive', canWrite, async (request) => {
    const { reason } = archiveEmployeeSchema.parse(request.body);
    return { employee: await employeeService.archive(activeSchoolId(request), request.params.id, reason) };
  });

  fastify.put('/:id/restore', canWrite, async (request) => ({
    employee: await employeeService.restore(activeSchoolId(request), request.params.id),
  }));

  fastify.delete('/:id', canDelete, async (request, reply) => {
    const { reason } = deleteEmployeeSchema.parse(request.body ?? {});
    await employeeService.remove(activeSchoolId(request), request.params.id, reason);
    return reply.code(204).send();
  });
  /* --------------------------------------------------------------- matières */

  /**
   * Ce que l'employé enseigne. En BLOC : c'est une seule décision.
   *
   * Sur l'employé et non sur son poste — un titulaire de primaire enseigne
   * trois unités, et un poste n'en nomme qu'une.
   */
  fastify.put('/:id/matieres', canWrite, async (request) => {
    const { uniteIds } = setUnitesSchema.parse(request.body);
    return {
      employee: await employeeService.setUnites(
        activeSchoolId(request),
        request.params.id,
        uniteIds
      ),
    };
  });

  /* --------------------------------------------------------------- contrats */

  /**
   * Imbriqués sous l'employé : un contrat n'existe pas seul, et l'URL le dit.
   * Elle porte aussi le contrôle du périmètre — on n'atteint pas le contrat
   * d'une autre école sans passer par un employé qu'on a le droit de lire.
   */
  fastify.get('/contrats/vocabulaires', canRead, async () => ({
    kinds: CONTRACT_KINDS.map((code) => ({ code, label: CONTRACT_LABELS[code] })),
  }));

  fastify.get('/:id/contrats', canRead, async (request) =>
    contratService.list(activeSchoolId(request), request.params.id));

  fastify.post('/:id/contrats', canWrite, async (request, reply) => {
    const body = createContractSchema.parse(request.body);
    const contract = await contratService.create(activeSchoolId(request), request.params.id, body);
    return reply.code(201).send({ contract });
  });

  fastify.put('/contrats/:contractId', canWrite, async (request) => ({
    contract: await contratService.update(
      activeSchoolId(request),
      request.params.contractId,
      updateContractSchema.parse(request.body)
    ),
  }));

  fastify.delete('/contrats/:contractId', canWrite, async (request, reply) => {
    await contratService.remove(activeSchoolId(request), request.params.contractId);
    return reply.code(204).send();
  });

  /* --------------------------------------------------------- disponibilités */

  fastify.get('/:id/disponibilites', canRead, async (request) =>
    contratService.listAvailability(
      activeSchoolId(request),
      request.params.id,
      availabilityQuery.parse(request.query)
    ));

  /** La semaine entière, d'un seul geste — jamais plage par plage. */
  fastify.put('/:id/disponibilites', canWrite, async (request) =>
    contratService.saveAvailability(
      activeSchoolId(request),
      request.params.id,
      saveAvailabilitySchema.parse(request.body)
    ));

  /* ------------------------------------------------ dossier : photo, pièces */

  fastify.get('/:id/documents', canRead, async (r) => ({
    documents: await employeeDocumentService.list(activeSchoolId(r), r.params.id),
  }));

  /**
   * Déposer une pièce. Multipart : le fichier sous « file », son libellé sous
   * « label ».
   *
   * On lit les CHAMPS AVANT le fichier : fastify-multipart consomme le flux, et
   * un champ déclaré après le fichier n'est plus lisible une fois le buffer
   * constitué. L'écran envoie donc le libellé en premier.
   */
  fastify.post('/:id/documents', canWrite, async (r, reply) => {
    const part = await r.file();
    if (!part) throw new BadRequestError('Aucun fichier téléversé');
    const label = part.fields?.label?.value ?? part.fields?.label ?? '';
    const buffer = await part.toBuffer();

    const doc = await employeeDocumentService.add(
      activeSchoolId(r),
      r.params.id,
      { label, fileName: part.filename, contentType: part.mimetype, buffer },
      { userId: r.user?.sub, userLabel: r.userLabel }
    );
    return reply.code(201).send({ document: doc });
  });

  fastify.delete('/:id/documents/:docId', canWrite, async (r, reply) => {
    await employeeDocumentService.remove(activeSchoolId(r), r.params.id, r.params.docId);
    return reply.code(204).send();
  });

  /** Enregistrer (ou remplacer) la photo. Multipart, champ « file ». */
  fastify.post('/:id/photo', canWrite, async (r, reply) => {
    const part = await r.file();
    if (!part) throw new BadRequestError('Aucun fichier téléversé');
    const buffer = await part.toBuffer();
    const employe = await employeeDocumentService.setPhoto(
      activeSchoolId(r), r.params.id, { contentType: part.mimetype, buffer }
    );
    return reply.code(201).send({ employee: employe });
  });
}
