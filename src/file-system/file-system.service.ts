import { BadRequestException, ConflictException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { CreateFileSystemDto } from './dto/create-file-system.dto';
import { UpdateFileSystemDto } from './dto/update-file-system.dto';

import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { PathResolver } from './utils/path-resolver';
import { FileEntry } from './interface/file-entry.interface';
import { StreamableFile } from '@nestjs/common';
import { lookup } from 'mime-types';



@Injectable()
export class FileSystemService implements OnModuleInit {

  private readonly root: string
  private readonly resolver: PathResolver

  constructor() {

    this.root = path.resolve(process.cwd(), 'storage/files')
    this.resolver = new PathResolver(this.root)

  }

  async onModuleInit() {
    await fs.mkdir(this.root, { recursive: true })
  }

  async list(relativePath: string = ''): Promise<FileEntry[]> {

    const directory = this.resolver.resolve(relativePath)

    const entries = await fs.readdir(directory, {
      withFileTypes: true
    })

    const result: FileEntry[] = []

    for (const entry of entries) {

      if (entry.isSymbolicLink()) {
        continue
      }

      const fullPath = path.join(directory, entry.name)
      const stats = await fs.stat(fullPath)

      const isDirectory = entry.isDirectory()

      result.push({
        name: entry.name,
        path: path.posix.join(
          relativePath.replace(/\\/g, '/'),
          entry.name
        ),
        type: isDirectory ? 'directory' : 'file',
        size: stats.size,
        extension: isDirectory ? null : path.extname(entry.name),
        createdAt: stats.birthtime,
        modifiedAt: stats.mtime
      })
    }

    return result

  }

  async createFolder(relativePath: string): Promise<void> {

    const directory = this.resolver.resolve(relativePath)

    try {
      await fs.mkdir(directory, {
        recursive: false
      })
    } catch (error: any) {

      if (error.code == 'EEXIST') {
        throw new ConflictException('La carpeta ya existe')
      }

      if (error.code === 'ENOENT') {
        throw new NotFoundException('La carpeta contenedora no existe')
      }

      throw error
    }
  }

  async upload(relativePath: string, file: Express.Multer.File): Promise<void> {

    if (!file) {
      throw new BadRequestException('No se recibió ningún archivo');
    }

    const directory = this.resolver.resolve(relativePath);

    const stats = await fs.stat(directory).catch(() => null)

    if (!stats?.isDirectory()) {
      throw new NotFoundException('La carpeta destino no existe')
    }

    const filename = path.basename(file.originalname)

    if (!filename || filename === '.' || filename === '..') {
      throw new BadRequestException('Nombre de archivo inválido');
    }

    const destination = this.resolver.resolve(path.join(relativePath, filename))

    try {

    } catch (error: any) {
      if (error.code === 'EEXIST') {
        throw new ConflictException('El archivo ya existe');
      }

      throw error

    }

  }

  async delete(relativePath: string): Promise<void> {
    if (!relativePath) {
      throw new BadRequestException('No puedes eliminar la raíz del sistema')
    }

    const target = this.resolver.resolve(relativePath)

    const stats = await fs.lstat(target).catch(() => null)

    if (!stats) {
      throw new NotFoundException('El elemento no existe')
    }

    if (stats.isSymbolicLink()) {
      throw new BadRequestException('No se permiten enlaces simbólicos')
    }

    await fs.rm(target, {
      recursive: stats.isDirectory(),
      force: false
    })

  }

  // Dentro de FileSystemService:

  async getFile(relativePath: string) {

    if (!relativePath) {
      throw new BadRequestException(
        'Debes especificar un archivo'
      );
    }

    const absolutePath = this.resolver.resolve(relativePath);

    const stats = await fs.lstat(absolutePath).catch(() => null);

    if (!stats || !stats.isFile()) {
      throw new NotFoundException(
        'El archivo no existe'
      );
    }

    return {
      absolutePath,
      filename: path.basename(absolutePath),
      mimeType: lookup(absolutePath) || 'application/octet-stream'
    };
  }

}