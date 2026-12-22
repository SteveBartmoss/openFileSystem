import { Controller, Get, Post, Body, Patch, Param, Delete, Query, UseInterceptors, UploadedFile, StreamableFile } from '@nestjs/common';
import { FileSystemService } from './file-system.service';
import { CreateFileSystemDto } from './dto/create-file-system.dto';
import { UpdateFileSystemDto } from './dto/update-file-system.dto';
import { CreateFolderDto } from './dto/create-folder.dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { createReadStream } from 'fs';
import { memoryStorage } from 'multer';

@Controller('file-system')
export class FileSystemController {

  constructor(private readonly fileSystemService: FileSystemService) { }

  @Get()
  async list(
    @Query('path') path: string = ''
  ) {
    return this.fileSystemService.list(path)
  }

  @Post('folders')
  async createFolder(
    @Body() dto: CreateFolderDto
  ) {
    await this.fileSystemService.createFolder(dto.path)

    return {
      message: 'Carpeta creada correctamente'
    }

  }

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: 20 * 1024 * 1024
      }
    })
  )
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @Body('path') path: string = ''
  ) {

    await this.fileSystemService.upload(path, file)

    return {
      message: 'Archivo subido correctamente',
      filename: file.originalname
    };

  }

  @Delete()
  async delete(
    @Query('path') path: string
  ) {
    await this.fileSystemService.delete(path)

    return {
      message: 'Elemento eliminado correctamente'
    }

  }

  @Get('download')
  async download(
    @Query('path') path: string
  ): Promise<StreamableFile> {

    const file = await this.fileSystemService.getFile(path);

    const stream = createReadStream(file.absolutePath);

    return new StreamableFile(stream, {
      type: file.mimeType,
      disposition: `attachment; filename*=UTF-8''${encodeURIComponent(file.filename)}`
    });
  }
}
