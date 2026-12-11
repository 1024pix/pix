import { generateCode } from '../../../shared/infrastructure/utils/code-generator.js';
import * as userRepository from '../../infrastructure/repositories/user.repository.js';

type UserRepository = typeof userRepository;

type UsernameGeneratorInput = {
  firstName: string;
  lastName: string;
  birthdate?: string | null;
};

/**
 * Service used to generate, check availability (one or multiples)
 * - Basic username is built from `firstName`, `lastName` and `birthdate`.
 * - `generateCode` function is used when basic username is not available.
 */
export class UsernameGeneratorService {
  #userRepository: UserRepository;
  #generateCode: (length: number, charset: string) => string;

  constructor(args = { userRepository, generateCode }) {
    this.#userRepository = args.userRepository;
    this.#generateCode = args.generateCode;
  }

  async generateAvailableUsername(userInput: UsernameGeneratorInput) {
    const generatedUsernames = await this.generateAvailableUsernames([userInput], () => 'user');
    return generatedUsernames.get('user');
  }

  async generateAvailableUsernames<I extends UsernameGeneratorInput, Key>(
    userInputs: I[],
    keyGenerator: (input: I) => Key,
  ) {
    const generatedUsernames = new Map<Key, string>();

    if (userInputs.length === 0) return generatedUsernames;

    const usernamesToProcess = userInputs.map((input) => ({
      username: UsernameGeneratorService.buildUsername(input),
      input,
    }));

    const reservedUsernames = new Set();
    let pendings = usernamesToProcess;

    while (pendings.length > 0) {
      const candidates = pendings.map((l) => l.username);
      const existingUsernames = await this.#userRepository.findExistingUsernames(candidates);

      const conflicts = [];
      for (const pending of pendings) {
        if (existingUsernames.includes(pending.username) || reservedUsernames.has(pending.username)) {
          conflicts.push(pending.input);
        } else {
          reservedUsernames.add(pending.username);
          generatedUsernames.set(keyGenerator(pending.input), pending.username);
        }
      }

      pendings = conflicts.map((input) => ({
        input,
        username: UsernameGeneratorService.buildUsername(input, () => this.#generateCode(4, 'numeric')),
      }));
    }

    return generatedUsernames;
  }

  static buildUsername(input: UsernameGeneratorInput, generateLastPart?: () => string) {
    const normalizeName = (value: string) =>
      value
        .toLowerCase()
        .normalize('NFD')
        .replace(/[^a-z0-9]+/g, '');

    const normalizedFirstName = normalizeName(input.firstName);
    const normalizedLastName = normalizeName(input.lastName);
    const [, month, day] = input.birthdate?.split('-') ?? ['', '00', '00'];

    const lastPart = generateLastPart?.() ?? `${day}${month}`;

    return `${normalizedFirstName}.${normalizedLastName}${lastPart}`;
  }
}

type UsernameAssignmentInput = UsernameGeneratorInput & { userId: number };

/**
 * Service used to generate, check availability and save username for one or multiple users.
 * - Basic username is built from `firstName`, `lastName` and `birthdate`.
 * - `generateCode` function is used when basic username is not available.
 */
export class UsernameAssignerService {
  #userRepository: UserRepository;
  #usernameGenerator: UsernameGeneratorService;

  constructor(args = { userRepository, generateCode }) {
    this.#userRepository = args.userRepository;
    this.#usernameGenerator = new UsernameGeneratorService(args);
  }

  async assignUsername(userInput: UsernameAssignmentInput) {
    const results = await this.assignUsernames([userInput]);
    return results.get(userInput.userId);
  }

  async assignUsernames(userInputs: UsernameAssignmentInput[]) {
    const generatedUsernames = await this.#usernameGenerator.generateAvailableUsernames(
      userInputs,
      (input) => input.userId,
    );

    const userRows = generatedUsernames
      .entries()
      .toArray()
      .map(([id, username]) => ({ id, username }));

    await this.#userRepository.batchUpdateUsernames(userRows);

    return generatedUsernames;
  }
}
