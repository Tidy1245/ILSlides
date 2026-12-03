package com.ilslides.app;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Walk document IDs within a single SAF tree without growing the call stack. */
final class ImageTreeScanner {
    static final String DIRECTORY = "vnd.android.document/directory";

    static final class Document {
        final String id, name, mime, folderName, folderPath, folderId;
        final long modifiedAt;

        Document(String id, String name, String mime, long modifiedAt) {
            this(id,name,mime,modifiedAt,"","","");
        }

        Document(String id, String name, String mime, long modifiedAt, String folderName, String folderPath, String folderId) {
            this.id=id; this.name=name; this.mime=mime; this.modifiedAt=modifiedAt;
            this.folderName=folderName; this.folderPath=folderPath; this.folderId=folderId;
        }

        boolean isImage() {
            return (mime!=null && mime.startsWith("image/")) ||
                (name!=null && name.toLowerCase(Locale.ROOT).matches(".*\\.(jpg|jpeg|png|webp|gif|heic|heif|bmp|avif)$"));
        }
    }

    interface Reader { List<Document> children(String parentId) throws Exception; }

    static final class Folder {
        final String id, name, path, parentId;
        Folder(String id, String name, String path, String parentId) {
            this.id=id; this.name=name; this.path=path; this.parentId=parentId;
        }
    }

    static final class Result {
        final List<Document> images=new ArrayList<>();
        final List<Folder> folders=new ArrayList<>();
    }

    static Result scan(String rootId, String rootName, Reader reader) throws Exception {
        ArrayDeque<Folder> pending=new ArrayDeque<>();
        Set<String> visited=new HashSet<>();
        Result result=new Result();
        pending.add(new Folder(rootId,rootName==null ? "" : rootName,"","")); visited.add(rootId);
        while (!pending.isEmpty()) {
            Folder folder=pending.removeFirst();
            for (Document document:reader.children(folder.id)) {
                if (document.id==null || !visited.add(document.id)) continue;
                if (DIRECTORY.equals(document.mime)) {
                    String name=document.name==null || document.name.isEmpty() ? "未命名資料夾" : document.name;
                    String path=folder.path.isEmpty() ? name : folder.path+"/"+name;
                    Folder child=new Folder(document.id,name,path,folder.id);
                    result.folders.add(child);
                    pending.addLast(child);
                } else if (document.isImage()) {
                    result.images.add(new Document(document.id,document.name,document.mime,document.modifiedAt,folder.name,folder.path,folder.id));
                }
            }
        }
        return result;
    }
}
